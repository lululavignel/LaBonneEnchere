export const configuration = {
  port: Number(process.env.PORT ?? 3001),
  // Les clés de cet objet sont celles attendues par le driver `pg`
  bdd: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5433),
    user: process.env.DB_USER ?? 'encheres',
    password: process.env.DB_PASSWORD ?? 'encheres',
    database: process.env.DB_NAME ?? 'encheres',
  },
};
