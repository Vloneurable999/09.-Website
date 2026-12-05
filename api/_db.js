// api/_db.js
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const defaultDbName = process.env.MONGODB_DB || "raveyns_club";

if (!uri) {
  throw new Error("Missing MONGODB_URI environment variable");
}

let clientPromise = globalThis._mongoClientPromise;

if (!clientPromise) {
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
  clientPromise = client.connect().catch((err) => {
    globalThis._mongoClientPromise = null;
    throw err;
  });
  globalThis._mongoClientPromise = clientPromise;
}

export async function getDb(dbName = defaultDbName) {
  const client = await clientPromise;
  return client.db(dbName);
}