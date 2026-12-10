// Local development server. On Vercel the "api" service (root vercel.json) uses src/app.ts as its entrypoint.
import app from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
  console.log(`Neo Mall API listening on http://localhost:${env.PORT}`);
});
