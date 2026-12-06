# R.B Samba — Central de Prospecção

Aplicação web com autenticação Supabase, carteira de contratantes, funil comercial, histórico de interações e próximos retornos.

## Funcionalidades

- Acesso por conta individual do Supabase Auth.
- Cadastro, listagem, atualização de etapa e exclusão de contratantes.
- Histórico por contratante: canal, direção, mensagem/resumo, resultado e data.
- Agendamento do próximo retorno por contratante.
- Painel com funil comercial e próximos retornos.
- Políticas RLS vinculando contratantes e interações ao usuário autenticado.

## Configuração

1. A aplicação usa a URL do projeto Supabase e uma Publishable key em `app.js`.
2. Nunca coloque uma Secret key ou `service_role` no navegador.
3. No Supabase, mantenha RLS ativo em `public.leads` e `public.interactions`.
4. O site usa a URL de produção cadastrada em Authentication > URL Configuration para confirmação de e-mail.
5. O Netlify publica os arquivos da branch principal do GitHub.

## Modelo de dados

- `leads`: dados do contratante, etapa comercial, observações e `next_follow_up_at`.
- `interactions`: histórico vinculado a `lead_id` e `user_id`.
- Cada interação precisa pertencer ao usuário autenticado e a um contratante desse mesmo usuário.

## Observações

- Contatos que existiam somente no antigo protótipo/localStorage não são migrados automaticamente.
- O histórico de interações é salvo diretamente no Supabase.
- Integrações de pesquisa automática, envio de mensagens e automações ainda não fazem parte desta etapa.
