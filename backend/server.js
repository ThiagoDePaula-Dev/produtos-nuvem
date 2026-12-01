const http = require('node:http');

const { SUPABASE_URL, SUPABASE_SECRET_KEY, PORT = 3000 } = process.env;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error('Faltam SUPABASE_URL e SUPABASE_SECRET_KEY (veja o .env.example).');
  process.exit(1);
}

const TABELA = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/produtos`;
const CAMPOS = 'id,nome,descricao,preco';

class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

async function banco(metodo, filtro, corpo) {
  const cabecalhos = {
    apikey: SUPABASE_SECRET_KEY,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
  if (SUPABASE_SECRET_KEY.startsWith('eyJ')) {
    cabecalhos.Authorization = `Bearer ${SUPABASE_SECRET_KEY}`;
  }

  const resposta = await fetch(`${TABELA}?${filtro}`, {
    method: metodo,
    headers: cabecalhos,
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(10000),
  });

  if (!resposta.ok) {
    console.error('Erro do Supabase:', resposta.status, await resposta.text());
    throw new ErroHttp(502, 'Erro ao acessar o banco de dados.');
  }
  return resposta.json();
}

async function lerJson(req) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    if (tamanho > 10000) throw new ErroHttp(413, 'Dados grandes demais.');
    partes.push(parte);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    throw new ErroHttp(400, 'Envie um JSON válido.');
  }
}

function validarProduto(dados) {
  const { nome, descricao = '', preco } = dados ?? {};

  if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 100) {
    throw new ErroHttp(400, 'O nome é obrigatório (até 100 caracteres).');
  }
  if (typeof descricao !== 'string' || descricao.trim().length > 500) {
    throw new ErroHttp(400, 'A descrição deve ter até 500 caracteres.');
  }
  if (typeof preco !== 'number' || !Number.isFinite(preco) || preco < 0 || preco > 99999999) {
    throw new ErroHttp(400, 'O preço deve ser um número entre 0 e 99999999.');
  }
  return { nome: nome.trim(), descricao: descricao.trim(), preco };
}

function responder(res, status, dados) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(dados === undefined ? '' : JSON.stringify(dados));
}

async function rotear(req, res) {
  const caminho = req.url.split('?')[0].replace(/\/+$/, '') || '/';

  if (req.method === 'OPTIONS') return responder(res, 204);

  if (caminho === '/' && req.method === 'GET') {
    return responder(res, 200, { status: 'API de produtos no ar' });
  }

  if (caminho === '/produtos') {
    if (req.method === 'GET') {
      return responder(res, 200, await banco('GET', `select=${CAMPOS}&order=id.asc`));
    }
    if (req.method === 'POST') {
      const produto = validarProduto(await lerJson(req));
      const [criado] = await banco('POST', `select=${CAMPOS}`, produto);
      return responder(res, 201, criado);
    }
    throw new ErroHttp(405, 'Método não permitido.');
  }

  const rota = caminho.match(/^\/produtos\/(\d{1,15})$/);
  if (rota) {
    const filtro = `id=eq.${rota[1]}&select=${CAMPOS}`;
    let linhas;

    if (req.method === 'GET') {
      linhas = await banco('GET', filtro);
    } else if (req.method === 'PUT') {
      linhas = await banco('PATCH', filtro, validarProduto(await lerJson(req)));
    } else if (req.method === 'DELETE') {
      linhas = await banco('DELETE', filtro);
    } else {
      throw new ErroHttp(405, 'Método não permitido.');
    }

    if (linhas.length === 0) throw new ErroHttp(404, 'Produto não encontrado.');
    return responder(res, 200, linhas[0]);
  }

  throw new ErroHttp(404, 'Rota não encontrada.');
}

http
  .createServer((req, res) => {
    rotear(req, res).catch((erro) => {
      const conhecido = erro instanceof ErroHttp;
      if (!conhecido) console.error(erro);
      responder(res, conhecido ? erro.status : 500, {
        erro: conhecido ? erro.message : 'Erro interno no servidor.',
      });
    });
  })
  .listen(PORT, '0.0.0.0', () => console.log(`API rodando na porta ${PORT}`));
