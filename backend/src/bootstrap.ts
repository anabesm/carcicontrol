import { HttpError } from "./lib/http-error";
import { prisma } from "./lib/prisma";
import { oxygenParameter } from "./medicoes/definitions";
import { bootstrapAdmin } from "./usuarios/bootstrap-admin";

async function bootstrap() {
  const maximum = Number(process.env.OD_MAX_POSSIVEL);
  if (!Number.isFinite(maximum) || maximum <= 0)
    throw new HttpError(400, "Defina OD_MAX_POSSIVEL com o limite de leitura do medidor em mg/L.");

  const result = await bootstrapAdmin(prisma, {
    nome: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    senha: process.env.ADMIN_PASSWORD,
  });
  await prisma.parametro.upsert({
    where: { codigo: oxygenParameter.codigo },
    create: { ...oxygenParameter, maxPossivel: maximum },
    update: {},
  });
  console.info(result.created ? "Administrador criado." : "Administrador existente preservado.");
  console.info("Oxigênio dissolvido cadastrado no catálogo. Configure a faixa em Parâmetros.");
}

void bootstrap()
  .catch((error: unknown) => {
    console.error(error instanceof HttpError ? error.message : "Falha na configuração inicial. Verifique o banco e as migrations.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
