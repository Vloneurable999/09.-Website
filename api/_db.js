// api/_db.js
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
  throw new Error("Missing MONGODB_URI environment variable");
}

let clientPromise = globalThis._mongoClientPromise;

if (!clientPromise) {
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
  clientPromise = client.connect();
  globalThis._mongoClientPromise = clientPromise;
}

export async function getDb(dbName = "raveyns_club") {
  const client = await clientPromise;
  return client.db(dbName);
}