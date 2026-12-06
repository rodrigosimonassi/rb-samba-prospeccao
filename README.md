# R.B Samba — Central de Prospecção

Aplicação web com autenticação Supabase, carteira de contratantes, funil comercial, histórico de interações, próximos retornos e gestão de parcerias recorrentes.

## Funcionalidades

- Acesso por conta individual do Supabase Auth.
- Cadastro, listagem, atualização de etapa e exclusão de contratantes.
- Histórico por contratante: canal, direção, mensagem/resumo, resultado e data.
- Agendamento do próximo retorno por contratante.
- Painel com funil comercial e próximos retornos.
- Parcerias mensais vinculadas a contratantes, com situação ativa, pausada ou encerrada.
- Geração dos próximos sete meses de compromissos e registro de apresentações realizadas ou canceladas.
- Políticas RLS vinculando contratantes, interações, parcerias e apresentações ao usuário autenticado.

## Configuração

1. A aplicação usa a URL do projeto Supabase e uma Publishable key em `app.js`.
2. Nunca coloque uma Secret key ou `service_role` no navegador.
3. No Supabase, mantenha RLS ativo em `public.leads` e `public.interactions`.
4. As tabelas de parcerias e apresentações usam RLS e privilégios para `authenticated`; não conceda acesso a `anon`.
5. O site usa a URL de produção cadastrada em Authentication > URL Configuration para confirmação de e-mail.
6. O Netlify publica os arquivos da branch principal do GitHub.

## Modelo de dados

- `leads`: dados do contratante, etapa comercial, observações e `next_follow_up_at`.
- `interactions`: histórico vinculado a `lead_id` e `user_id`.
- `partnerships`: acordo mensal, dia reservado, horário, valor e situação.
- `partnership_events`: apresentações agendadas, realizadas ou canceladas.
- Cada interação precisa pertencer ao usuário autenticado e a um contratante desse mesmo usuário.

## Observações

- Contatos que existiam somente no antigo protótipo/localStorage não são migrados automaticamente.
- O histórico de interações é salvo diretamente no Supabase.
- Integrações de pesquisa automática, envio de mensagens e automações ainda não fazem parte desta etapa.
