export const oxygenParameter = {
  codigo: "OD",
  nome: "Oxigênio dissolvido",
  unidadePadrao: "mg/L",
  minPossivel: 0,
} as const;

export const supportedCodes: string[] = [
  oxygenParameter.codigo,
  "TEMPERATURA",
  "SALINIDADE",
  "PH",
  "NH3",
];
