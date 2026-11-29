import { DateTime } from "luxon";
import { hashPassword } from "./auth/password";
import { env } from "./config/env";
import { HttpError } from "./lib/http-error";
import { prisma } from "./lib/prisma";
import { oxygenParameter } from "./medicoes/definitions";
import { assessValue, resolveFaixa } from "./medicoes/rules";
import { parametroConfigSelect } from "./medicoes/selects";
import { validateNewUser } from "./usuarios/validation";

const adminEmail = "nivaldo@carcicontrol.test";
const employeeEmail = "marcio@carcicontrol.test";
const timezone = "America/Sao_Paulo";

async function seedValidation() {
  if (process.env.NODE_ENV === "production" || !new URL(env.databaseUrl).pathname.endsWith("_validacao"))
    throw new HttpError(400, "Use o seed em um banco separado com nome terminado em _validacao e NODE_ENV diferente de production.");

  const adminInput = validateNewUser({
    nome: "Nivaldo",
    email: adminEmail,
    senha: process.env.VALIDACAO_NIVALDO_PASSWORD,
  });
  const employeeInput = validateNewUser({
    nome: "Marcio",
    email: employeeEmail,
    senha: process.env.VALIDACAO_MARCIO_PASSWORD,
  });
  const [adminPassword, employeePassword] = await Promise.all([
    hashPassword(adminInput.senha),
    hashPassword(employeeInput.senha),
  ]);
  const now = DateTime.now().setZone(timezone);
  const calendarDate = (daysAgo: number) =>
    new Date(now.minus({ days: daysAgo }).toISODate()!);
  const at = (daysAgo: number, hour: number, minute = 0) =>
    now.minus({ days: daysAgo }).set({ hour, minute, second: 0, millisecond: 0 }).toJSDate();

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(9172640)`;
    const existing = await tx.usuario.findMany({
      where: { email: { in: [adminEmail, employeeEmail] } },
      select: { email: true, perfil: true },
    });
    if (
      existing.some((user) => user.email === adminEmail && user.perfil === "ADMINISTRADOR") &&
      existing.some((user) => user.email === employeeEmail && user.perfil === "FUNCIONARIO")
    ) return false;

    const counts = await Promise.all([
      tx.usuario.count(),
      tx.viveiro.count(),
      tx.parametro.count(),
      tx.compraDespesa.count(),
      tx.contatoWhatsApp.count(),
      tx.configResumoWhatsApp.count(),
    ]);
    if (counts.some(Boolean))
      throw new HttpError(409, "O banco de validação já contém dados. Escolha outro banco de validação vazio.");

    const admin = await tx.usuario.create({
      data: { ...adminInput, senha: adminPassword, perfil: "ADMINISTRADOR" },
    });
    const employee = await tx.usuario.create({
      data: { ...employeeInput, senha: employeePassword, perfil: "FUNCIONARIO", criadoPor: admin.id },
    });
    const parameter = await tx.parametro.create({
      data: {
        ...oxygenParameter,
        maxPossivel: 30,
        faixas: {
          create: {
            minIdeal: 5,
            maxIdeal: 7,
            descricao: "Faixa global de oxigênio dissolvido",
            criadoPor: admin.id,
          },
        },
        rotinas: {
          create: ["06:00", "16:00"].map((horario) => ({
            horario,
            fuso: timezone,
            toleranciaMinutos: 60,
            criadoPor: admin.id,
          })),
        },
      },
      select: parametroConfigSelect,
    });
    const range = resolveFaixa(parameter);

    const ponds = [
      { number: 1, area: 6200, depth: 1.35, begun: 56, harvest: -44, stocked: 155000 },
      { number: 2, area: 4800, depth: 1.25, begun: 33, harvest: -67, stocked: 115000 },
      { number: 3, area: 5500, depth: 1.30, begun: 106, harvest: 9, stocked: 135000 },
    ];
    for (const pond of ponds) {
      const closed = pond.harvest > 0;
      const ending = closed ? at(pond.harvest, 9) : null;
      const viveiro = await tx.viveiro.create({
        data: {
          identificador: `Viveiro ${pond.number}`,
          area: pond.area,
          profundidadeMedia: pond.depth,
          status: closed ? "DISPONIVEL" : "OCUPADO",
          criadoEm: calendarDate(120),
        },
      });
      const cycle = await tx.cicloCultivo.create({
        data: {
          viveiroId: viveiro.id,
          dataInicio: calendarDate(pond.begun),
          qtdLarvasInicial: pond.stocked,
          areaPovoamentoM2: pond.area,
          previsaoDespesca: calendarDate(pond.harvest),
          status: closed ? "FINALIZADO" : "ATIVO",
          dataEncerramento: ending,
          motivoEncerramento: closed ? "VENDA" : null,
          pesoFinal: closed ? 1830 : null,
          quantidadeFinal: closed ? 101000 : null,
          observacaoEncerramento: closed ? "Despesca integral e retirada no local." : null,
          criadoPor: admin.id,
          criadoEm: calendarDate(pond.begun),
        },
      });
      const lastDay = closed ? pond.harvest + 1 : 0;
      const readings = [];
      for (let daysAgo = lastDay + 13; daysAgo >= lastDay; daysAgo--) {
        const morning = at(daysAgo, 6, 5 + ((daysAgo + pond.number) % 13));
        const afternoon = at(daysAgo, 16, 4 + ((daysAgo + pond.number) % 15));
        const lowAlert = !closed && ((pond.number === 1 && daysAgo === 3) || (pond.number === 2 && daysAgo === 1));
        readings.push(
          { at: morning, value: lowAlert ? (pond.number === 1 ? 4.4 : 4.7) : (50 + ((daysAgo * 7 + pond.number * 3) % 11)) / 10 },
          { at: afternoon, value: (59 + ((daysAgo * 3 + pond.number * 2) % 11)) / 10 },
        );
      }
      for (const reading of readings) {
        if (reading.at > now.toJSDate()) continue;
        const result = assessValue(parameter, range, reading.value);
        const anomaly = result.direction !== null;
        const resolved = anomaly && pond.number === 1;
        await tx.medicao.create({
          data: {
            cicloId: cycle.id,
            parametroId: parameter.id,
            valor: reading.value,
            unidade: parameter.unidadePadrao,
            medidoEm: reading.at,
            criadoEm: reading.at,
            registradoPorId: employee.id,
            confirmadaForaFaixa: anomaly,
            faixaParametroId: range.id,
            minIdealAplicado: range.minIdeal,
            maxIdealAplicado: range.maxIdeal,
            ...(anomaly && {
              alertas: {
                create: {
                  dataHora: reading.at,
                  valorMedido: reading.value,
                  limiteViolado: result.limiteViolado,
                  gravidade: result.gravidade,
                  ...(resolved && {
                    status: "RESOLVIDO",
                    resolvidoEm: at(3, 16, 30),
                    resolvidoPorId: admin.id,
                    observacaoResolucao: "Aerador revisado e leitura da tarde dentro da faixa.",
                  }),
                },
              },
            }),
          },
        });
      }
      const expenseDate = at(closed ? 20 : 10, 10);
      const quantity = closed ? 600 : pond.number === 1 ? 300 : 200;
      const unitPrice = 5.8;
      const total = Math.round(quantity * unitPrice * 100) / 100;
      await tx.compraDespesa.create({
        data: {
          viveiroId: viveiro.id,
          cicloId: cycle.id,
          data: expenseDate,
          valorTotal: total,
          formaPagamento: "Pix",
          statusPagamento: "PAGO",
          criadoPor: admin.id,
          criadoEm: expenseDate,
          itens: {
            create: {
              categoria: "RACAO",
              descricao: "Ração peletizada para camarão",
              quantidade: quantity,
              unidade: "kg",
              valorUnit: unitPrice,
              valorTotalItem: total,
            },
          },
        },
      });
      const eventAt = ending ?? at(pond.number === 1 ? 3 : 5, 10);
      await tx.eventoOperacional.create({
        data: {
          viveiroId: viveiro.id,
          cicloId: cycle.id,
          dataHora: eventAt,
          tipo: closed ? "ENCERRAMENTO_VENDA" : "MANUTENCAO",
          descricao: closed ? "Despesca integral do lote." :
            pond.number === 1 ? "Limpeza da proteção e revisão do aerador." :
              "Inspeção do cabo e das boias do aerador.",
          criadoPor: admin.id,
          criadoEm: eventAt,
        },
      });
      if (ending)
        await tx.venda.create({
          data: {
            viveiroId: viveiro.id,
            cicloId: cycle.id,
            data: ending,
            compradorNome: "Distribuidor regional",
            pesoTotalKg: 1830,
            precoPorKg: 22.5,
            valorTotal: 41175,
            criadoPor: admin.id,
            criadoEm: ending,
          },
        });
    }
    return true;
  });
}

void seedValidation()
  .then((created) => console.info(created
    ? "Base de validação preparada com Nivaldo, Marcio, três viveiros e leituras de oxigênio."
    : "Base de validação já preparada. Registros e senhas foram preservados."))
  .catch((error: unknown) => {
    console.error(error instanceof HttpError ? error.message : "Falha ao preparar o cenário. Verifique o banco e as migrations.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
