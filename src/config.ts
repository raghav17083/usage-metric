import dotenv from "dotenv";

dotenv.config();

export const config = {
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgres://primalabs:primalabs@localhost:5432/primalabs",
  port: Number(process.env.PORT ?? 3000),
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
};
