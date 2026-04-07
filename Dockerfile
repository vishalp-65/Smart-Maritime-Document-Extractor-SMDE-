FROM node:20-alpine

WORKDIR /app

# Install build tools if needed
RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm install

COPY . .

# Build TypeScript if needed
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "dev"]
