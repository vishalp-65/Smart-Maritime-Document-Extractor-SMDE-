import { AppDataSource } from "../dataSource";
import { Session } from "../entities/Session";

const repo = () => AppDataSource.getRepository(Session);

export async function upsertSession(id: string): Promise<Session> {
    const existing = await repo().findOneBy({ id });
    if (existing) {
        existing.updatedAt = new Date();
        return repo().save(existing);
    }
    return repo().save(repo().create({ id }));
}

export async function findSession(id: string): Promise<Session | null> {
    return repo().findOneBy({ id });
}
