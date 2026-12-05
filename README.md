# CarciControl

Aplicação web para gestão de viveiros e ciclos de cultivo de camarão.

[Acesse o CarciControl online](https://carcicontrol.onrender.com/)

## Execução local

Use Node.js 24 LTS, npm e Docker Desktop com containers Linux. No primeiro uso,
copie `backend/.env.example` para `backend/.env`. Defina a senha do PostgreSQL em
`POSTGRES_PASSWORD`, `DATABASE_URL` e `TEST_DATABASE_URL`. Codifique os caracteres
especiais da senha nas URLs. Defina senhas distintas para
`VALIDACAO_NIVALDO_PASSWORD` e `VALIDACAO_MARCIO_PASSWORD`.

Se você já tem o volume com o banco `carcicontrol`, rode `npm run db:start`
na pasta `backend` e crie o banco separado, se ainda estiver ausente:

```powershell
docker compose exec db createdb -U carcicontrol carcicontrol_validacao
```

Em `backend/.env`, ajuste `POSTGRES_DB=carcicontrol_validacao` e o nome do banco
na `DATABASE_URL`. Use o usuário e a senha do volume existente.

Em um terminal na pasta `backend`:

```powershell
npm ci
npm run db:start
npm run db:migrate
npm run build
npm run db:seed:validacao
npm run dev
```

Em outro terminal na pasta `frontend`:

```powershell
npm ci
npm run dev
```

Abra `http://127.0.0.1:5173`. Use as senhas definidas no `.env` para
`nivaldo@carcicontrol.test` (administrador) e
`marcio@carcicontrol.test` (funcionário).

## Base de validação

O cenário usa os nomes e o perfil de operação informados. Inclui Viveiro 1 e
Viveiro 2 com ciclos em andamento, Viveiro 3 disponível após despesca, leituras
exclusivas de oxigênio dissolvido, rotinas, alertas, ocorrências, despesas e uma
venda. Todas as dimensões, datas, quantidades, leituras e transações são simuladas.
O seed exige banco separado terminado em `_validacao` e ambiente diferente de
`production`. Uma segunda execução preserva os registros já criados.

Para o trabalho acadêmico, descreva o teste como “validação funcional com dados
sintéticos representativos do processo informado pela empresa”. A validação com
dados da empresa depende da coleta dos registros e da autorização para usá-los.

- [Backend e testes de API](backend/README.md)
- [Frontend e testes no navegador](frontend/README.md)
