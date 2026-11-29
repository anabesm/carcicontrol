const { HttpError } = require("../../dist/lib/http-error");
const { oxygenParameter } = require("../../dist/medicoes/definitions");

const measurementFixtures = [
  { ...oxygenParameter, maxPossivel: 30, minIdeal: 5, maxIdeal: 7 },
  { codigo: "TEMPERATURA", nome: "Temperatura", unidadePadrao: "°C", minPossivel: -5, maxPossivel: 60, minIdeal: 28, maxIdeal: 33 },
  { codigo: "SALINIDADE", nome: "Salinidade", unidadePadrao: "ppt", minPossivel: 0, maxPossivel: 100, minIdeal: 15, maxIdeal: 35 },
  { codigo: "PH", nome: "pH", unidadePadrao: "pH", minPossivel: 0, maxPossivel: 14, minIdeal: 7.5, maxIdeal: 8.5 },
];

async function seedMeasurementFixtures(db, adminId, definitions = measurementFixtures) {
  return db.$transaction(async (tx) => {
    const admin = await tx.usuario.findFirst({
      where: { id: adminId, perfil: "ADMINISTRADOR", status: "ATIVO" },
      select: { id: true },
    });
    if (!admin)
      throw new HttpError(
        403,
        "Use um administrador ativo para preparar as faixas de demonstração.",
      );
    let parametersCreated = 0;
    let rangesCreated = 0;
    for (const definition of definitions) {
      let parameter = await tx.parametro.findUnique({ where: { codigo: definition.codigo } });
      if (!parameter) {
        parameter = await tx.parametro.create({
          data: {
            codigo: definition.codigo,
            nome: definition.nome,
            unidadePadrao: definition.unidadePadrao,
            minPossivel: definition.minPossivel,
            maxPossivel: definition.maxPossivel,
          },
        });
        parametersCreated++;
      } else if (
        !parameter.ativo ||
        parameter.unidadePadrao !== definition.unidadePadrao ||
        parameter.minPossivel === null ||
        parameter.maxPossivel === null ||
        parameter.minPossivel > definition.minIdeal ||
        parameter.maxPossivel < definition.maxIdeal
      ) {
        throw new HttpError(
          409,
          `O parâmetro ${definition.codigo} já existe com configuração incompatível. Os dados existentes foram preservados.`,
        );
      }
      const existingRange = await tx.faixaParametro.findFirst({
        where: { parametroId: parameter.id, viveiroId: null, ativo: true },
        select: { id: true },
      });
      if (!existingRange) {
        await tx.faixaParametro.create({
          data: {
            parametroId: parameter.id,
            minIdeal: definition.minIdeal,
            maxIdeal: definition.maxIdeal,
            descricao: "Exemplo de faixa ideal para demonstração",
            demonstrativa: true,
            criadoPor: admin.id,
          },
        });
        rangesCreated++;
      }
    }
    return { parametersCreated, rangesCreated };
  });
}

module.exports = { measurementFixtures, seedMeasurementFixtures };
