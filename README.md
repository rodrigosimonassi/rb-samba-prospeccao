# R.B Samba — Central de Prospecção

Primeira entrega do sistema comercial próprio do R.B Samba.

## O que já funciona nesta etapa
- Painel com indicadores e funil comercial.
- Cadastro de estabelecimentos e produtores.
- Busca por nome, cidade e responsável.
- Atualização da etapa comercial.
- Quadro de negociações.
- Atalhos para WhatsApp e Instagram quando o contato está cadastrado.
- Persistência provisória no `localStorage` do navegador.

## O que ainda NÃO está conectado
Esta é uma primeira versão de interface funcional. Os dados ficam apenas no navegador utilizado e ainda não são compartilhados entre dispositivos. Login, Supabase, pesquisa automática, IA e envio automatizado não estão ativos nesta etapa.

## Executar localmente
Abra `index.html` no navegador. Não é necessário instalar dependências.

## Publicar no Netlify
1. Crie um repositório GitHub novo, por exemplo `rb-samba-prospeccao`.
2. Envie todos os arquivos desta pasta para a raiz do repositório.
3. No Netlify, escolha **Add new site → Import an existing project**.
4. Conecte o GitHub e selecione `rb-samba-prospeccao`.
5. Como é um site estático, deixe Build command vazio e Publish directory como `.`.
6. Publique.

## Próxima etapa: Supabase
1. Crie um projeto no Supabase.
2. Abra SQL Editor.
3. Execute o conteúdo de `supabase/schema.sql`.
4. Configure as variáveis públicas `SUPABASE_URL` e `SUPABASE_ANON_KEY` na aplicação na próxima etapa.
5. Nunca coloque `service_role` ou chaves privadas no navegador ou no GitHub.

## Segurança e automação
- Integrações externas devem usar funções server-side e segredos armazenados no ambiente do servidor.
- O envio de mensagens será feito por canais oficiais e com aprovação/configuração explícita.
- Não automatizar disparos em massa, scraping proibido ou ações que violem termos das plataformas.
