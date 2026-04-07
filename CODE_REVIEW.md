# Code Review: add document extraction endpoint

## Overall Assessment

Before we move this to production, we need to address some critical architectural and security issues. Specifically, we need to move away from synchronous file operations, secure our API keys, and follow the project's ADR for data persistence and LLM service usage. Hardcoding credentials and using global variables for state are blockers for review.

I've left specific feedback on the implementation below.

---

## Blocking the Event Loop in Node.js

One thing I want to call out is the use of `fs.readFileSync` and `fs.copyFileSync`. For anyone coming from a traditional multi-threaded background (like Java or Python), blocking the thread for a file operation is standard practice.

However, Node.js is single-threaded. When you use a "Sync" method in a route handler, you're literally pausing the entire server. No other user can get a response until that file operation is finished.

Always stick to the asynchronous versions (like `fs.promises.readFile`) in our codebase. This ensures the event loop remains free to handle other concurrent requests while we're waiting for the file system.

---

## Specific Feedback

### Environment and Security

**Line 9: Hardcoded API Key**
`const client = new Anthropic({ apiKey: 'sk-ant-REDACTED' });`

Security risk here - we should never commit secrets to the repo. Please move this to the `.env` file and use `process.env.ANTHROPIC_API_KEY`. Check our `src/config` for how we've centralized these settings.

### Middleware and Validation

**Line 13: Request Handling**
`const file = req.file;`

This will be undefined because the route doesn't have a multipart parser middleware. We've got a standard `upload` middleware configured already that you should use on this route definition. Also, please add Zod validation for the request body to keep our inputs strict.

### File and Resource Management

**Lines 21-25: Performance**
`const fileData = fs.readFileSync(file.path);`
`fs.copyFileSync(file.path, savedPath);`

As mentioned above, these need to be replaced with our async equivalents. Also, per ADR Section 3, we store document binaries in the DB for recovery rather than an `uploads` folder. This makes our workers stateless and easier to scale.

### LLM Integration

**Line 28: Model Configuration**
`model: 'claude-opus-4-6'`

This isn't a valid model ID (should be `claude-3-opus-20240229`). That said, don't call the SDK directly here. Use our `LLMService` wrapper so we can easily swap models via config without touching the route logic.

**Line 47: Response Parsing**
`const result = JSON.parse(response.content[0].text);`

This is brittle. Claude often includes extra text or formatting before/after the JSON. Use our `SafeJSONParser` utility to handle the cleanup and ensure we don't throw 500s on unexpected model output.

### State Management

**Line 50: Persistence**
`global.extractions = global.extractions || [];`

Don't use `global` for data. It's lost on server restart and doesn't work once we deploy to a cluster. Use the `ExtractionRepository` to save the results to PostgreSQL as outlined in our architecture docs.

---

## Next steps for the refactor:

1. Swap sync file methods for async ones.
2. Replace Anthropic SDK with our `LLMService`.
3. Use the database repository for persistence instead of the global array.
4. Add the `upload` and validation middleware to the route.

I've also added a `docker-compose.yml` and `Dockerfile` to the root of the repo. You'll need these to test the database persistence requirement locally without having to manually install PostgreSQL.

Let me know if you need any clarification on the project patterns. Nice work on the prototype!
