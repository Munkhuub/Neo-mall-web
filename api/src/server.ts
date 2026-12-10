// Local development server. On Vercel, api/index.ts is the entry instead.
import app from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
  console.log(`Neo Mall API listening on http://localhost:${env.PORT}`);
});
