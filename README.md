# CRUD de produtos na nuvem

## Como as partes se conversam

```
Seu navegador ──(porta 80)────> VM 2: front-end (Nginx entrega HTML, CSS e JS)
Seu navegador ──(porta 3000)──> VM 1: back-end (API em Node.js)
                                  └──(HTTPS + chave secreta)──> Supabase (banco)
```

Ponto importante: o JavaScript do front roda **no navegador**, não na VM 2. Por isso a porta 3000 da VM 1 precisa ficar aberta para a internet, e a API precisa liberar o CORS.

## O que cada arquivo faz

| Arquivo | Função |
|---|---|
| `banco/schema.sql` | Cria a tabela `produtos` e dois exemplos |
| `backend/server.js` | API REST: rotas, validação e conversa com o banco |
| `backend/.env.example` | Modelo das variáveis secretas |
| `backend/produtos-api.service` | Mantém a API ligada na VM |
| `frontend/config.js` | Endereço da API (o único que você muda no front) |
| `frontend/api.js` | Funções comuns às duas telas |
| `frontend/index.html` + `produtos.js` | Listar, cadastrar, atualizar e excluir |
| `frontend/consulta.html` + `consulta.js` | Consulta por ID |
| `frontend/style.css` | Visual |

| Rota | O que faz |
|---|---|
| `GET /produtos` | Lista todos |
| `GET /produtos/:id` | Busca um |
| `POST /produtos` | Cadastra |
| `PUT /produtos/:id` | Altera |
| `DELETE /produtos/:id` | Exclui |

O back-end usa só o que já vem no Node.js, então não precisa de `npm install`.

## 1. Banco (Supabase)

1. Abra o projeto, vá em **SQL Editor > New query**, cole o conteúdo de `banco/schema.sql` e clique em **Run**.
2. Copie a **URL do projeto** (`https://xxxx.supabase.co`).
3. Em **Project Settings > API Keys**, copie a **secret key** (`sb_secret_...`).

A chave secreta dá acesso a **todos os dados do projeto**. Ela fica só no `.env` do back-end: nunca no front, no GitHub ou em print.

## 2. Testar no seu computador (Node 20.6 ou mais novo)

```bash
cd backend
cp .env.example .env      # preencha a URL e a chave
npm run dev
```

Abra `http://localhost:3000/produtos` e depois o arquivo `frontend/index.html`.

## 3. Enviar para o GitHub

Crie no GitHub um repositório **público e vazio** chamado `produtos-nuvem`. Na pasta do projeto:

```bash
git init
git add .
git status          # confira: o .env NÃO pode aparecer
git commit -m "CRUD de produtos"
git branch -M main
git remote add origin https://github.com/ThiagoYan-1207/produtos-nuvem.git
git push -u origin main
```

Use o `git` e não o upload pelo site, porque só o `git` respeita o `.gitignore`.

## 4. VM 1: back-end

No console da AWS: **EC2 > Launch instance**.

| Campo | Valor |
|---|---|
| Nome | `produtos-backend` |
| Sistema | Ubuntu Server 24.04 LTS |
| Tipo | um marcado como *Free tier eligible* (ex.: `t3.micro`) |
| Key pair | crie uma e guarde o arquivo |
| IP público | habilitado |
| Security group | SSH (22) e **Custom TCP 3000** com origem `0.0.0.0/0` |

O *security group* é o firewall da VM. Para conectar: selecione a instância > **Connect > EC2 Instance Connect** (terminal no navegador). Para esse método funcionar, a porta 22 precisa aceitar o acesso do serviço; para a demonstração, o mais simples é `0.0.0.0/0`, e depois você apaga a VM.

No terminal da VM:

```bash
# instala o Node.js
sudo apt update
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs

# baixa o projeto
git clone https://github.com/ThiagoYan-1207/produtos-nuvem.git
cd produtos-nuvem/backend

# configura as chaves (salvar: Ctrl+O, Enter; sair: Ctrl+X)
cp .env.example .env
nano .env
chmod 600 .env

# liga a API como serviço
sudo cp produtos-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now produtos-api

# confere
sudo systemctl status produtos-api
curl http://localhost:3000/produtos
```

No seu navegador, abra `http://IP_DO_BACKEND:3000/produtos`. Deve aparecer o JSON.

## 5. VM 2: front-end

Crie outra instância igual, com o nome `produtos-frontend` e um security group com SSH (22) e **HTTP (80)** de `0.0.0.0/0`.

```bash
sudo apt update
sudo apt install -y nginx git
git clone https://github.com/ThiagoYan-1207/produtos-nuvem.git
sudo cp produtos-nuvem/frontend/* /var/www/html/
sudo nano /var/www/html/config.js
```

No `config.js`, deixe assim, com o IP público da **VM 1**:

```js
const API_URL = 'http://IP_DO_BACKEND:3000';
```

Abra `http://IP_DO_FRONTEND` (com **http**, não https).

## 6. Roteiro da demonstração

1. Mostre as **duas VMs** no console da AWS e a tabela no Supabase.
2. Abra o front e liste os produtos (GET).
3. Cadastre um produto **com descrição** (POST) e mostre a linha no Supabase.
4. Clique em **Editar**, mude algo e clique em **Atualizar** (PUT). Mostre no Supabase.
5. Em **Consultar por ID**, busque esse produto e depois um ID que não existe.
6. Exclua o produto (DELETE).

## Perguntas que o professor pode fazer

- **Por que o front não acessa o Supabase direto?** O trabalho pede o back-end separado, e assim a chave secreta não vai para o navegador.
- **O que é CORS?** O navegador bloqueia chamadas para outro endereço, a menos que a API autorize.
- **Para que serve o RLS ligado sem políticas?** Bloqueia a chave pública; só a chave secreta do back-end acessa.
- **Para que serve o systemd?** Mantém a API ligada depois de fechar o terminal, e a reinicia se cair.
- **A API é segura?** Ela valida os dados, mas não tem login: quem souber o endereço consegue usar. Em produção seriam necessários autenticação e HTTPS.

## Se der erro

| Sintoma | O que verificar |
|---|---|
| Front mostra "Não foi possível falar com a API" | IP no `config.js`, porta 3000 no security group, serviço ligado |
| "Erro ao acessar o banco de dados" | URL e chave no `.env`, SQL executado. Depois: `sudo systemctl restart produtos-api` |
| Serviço não inicia | `sudo journalctl -u produtos-api -n 30` |
| Parou depois de desligar a VM | O IP público muda: atualize o `config.js` |
| Mudou o front e nada mudou | Recarregue com Ctrl+F5 |

## Depois da apresentação

Encerre (*Terminate*) as duas instâncias para não gastar crédito ou gerar cobrança.
