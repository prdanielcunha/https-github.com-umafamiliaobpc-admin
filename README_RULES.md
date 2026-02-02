
# Segurança do Backend (Vercel Serverless)

O backend de segurança e permissões foi migrado de Cloud Functions para **Next.js API Routes** (Serverless Functions) na Vercel.

## Configuração Obrigatória na Vercel

Para que as funções de administração funcionem, você deve configurar as seguintes Variáveis de Ambiente no painel do projeto na Vercel:

1.  **`OWNER_EMAIL`**
    *   O e-mail do dono do sistema. Este e-mail terá permissão para executar o "Bootstrap" e recuperar o acesso Master caso todos os acessos sejam perdidos.
    *   Exemplo: `admin@familiaobpc.com`

2.  **`FIREBASE_SERVICE_ACCOUNT_KEY`**
    *   O conteúdo do arquivo JSON da conta de serviço do Firebase.
    *   **Como obter:**
        1.  Console do Firebase > Configurações do Projeto > Contas de Serviço.
        2.  "Gerar nova chave privada".
        3.  Abra o arquivo `.json` baixado.
        4.  Copie TODO o conteúdo.
        5.  Cole como valor desta variável na Vercel.
    *   **Nota:** Se houver erros de quebra de linha (`\n`) na chave privada ao rodar na Vercel, o código já possui um utilitário para tratar isso, mas certifique-se de copiar o JSON minificado se possível.

## Endpoints Disponíveis

As funções agora residem em `/app/api/admin/*`:

*   `/api/admin/bootstrap`: Define o Admin Master inicial (Restrito ao `OWNER_EMAIL`).
*   `/api/admin/set-master`: Promove/Rebaixa Admin Masters (Restrito a Admin Masters).
*   `/api/admin/grant-access`: Atribui cargos de sistema e atualiza Claims.
*   `/api/admin/revoke-access`: Remove cargos e atualiza Claims.

## Segurança do Firestore (Rules)

Mantenha as regras do `firestore.rules` atualizadas. Elas garantem que o frontend não possa escrever diretamente em coleções sensíveis (`roleAssignments`, `globalRoles`), forçando o uso dessas APIs seguras.
