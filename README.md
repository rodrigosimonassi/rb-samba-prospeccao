# R.B Samba — Central de Prospecção

Versão com autenticação Supabase e persistência online.

## Configuração antes do deploy

1. Abra `app.js`.
2. Substitua `COLE_AQUI_SUA_PUBLISHABLE_KEY` pela Publishable key do projeto Supabase.
3. Não use Secret key nem service_role no navegador.
4. No Supabase, confirme que o script `supabase/schema.sql` foi executado e que RLS está habilitado nas tabelas `leads` e `interactions`.
5. No Supabase Authentication, configure o provedor de e-mail. Para teste, pode desativar temporariamente a confirmação de e-mail em Authentication > Providers > Email; para produção, mantenha confirmação e configure SMTP.
6. Publique os arquivos na raiz do repositório GitHub conectado ao Netlify.

## Observações

- O usuário precisa criar uma conta ou entrar pela tela inicial.
- As políticas RLS vinculam os registros ao usuário autenticado.
- A Publishable key é destinada ao frontend; nunca exponha Secret/service_role.
- Os dados antigos que estavam apenas no localStorage não são migrados automaticamente. Cadastre novamente os contatos de teste depois de conectar.
- Esta etapa conecta cadastro, listagem, alteração de etapa e exclusão à tabela `leads`. O histórico de `interactions`, automações, pesquisa de contratantes e IA serão etapas posteriores.
