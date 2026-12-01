const $ = (id) => document.getElementById(id);
const form = $('form-produto');
let idEmEdicao = null;

function celula(texto, classe) {
  const td = document.createElement('td');
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

function botao(texto, classe, acao) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.className = classe;
  b.addEventListener('click', acao);
  return b;
}

async function carregar() {
  try {
    const produtos = await api('/produtos');
    $('lista').replaceChildren(
      ...produtos.map((p) => {
        const linha = document.createElement('tr');
        const acoes = celula('', 'acoes');
        acoes.append(
          botao('Editar', 'secundario', () => editar(p)),
          botao('Excluir', 'perigo', () => excluir(p)),
        );
        linha.append(
          celula(p.id),
          celula(p.nome, 'nome'),
          celula(p.descricao || '-', 'descricao'),
          celula(formatarPreco(p.preco), 'preco'),
          acoes,
        );
        return linha;
      }),
    );
    $('vazio').hidden = produtos.length > 0;
    $('total').textContent = `${produtos.length} ${produtos.length === 1 ? 'item' : 'itens'}`;
  } catch (erro) {
    mostrarAviso(erro.message, 'erro');
  }
}

function editar(produto) {
  idEmEdicao = produto.id;
  $('nome').value = produto.nome;
  $('descricao').value = produto.descricao;
  $('preco').value = produto.preco;
  $('titulo-form').textContent = `Alterar produto #${produto.id}`;
  $('botao-salvar').textContent = 'Atualizar';
  $('botao-cancelar').hidden = false;
  $('nome').focus();
}

function limparFormulario() {
  idEmEdicao = null;
  form.reset();
  $('titulo-form').textContent = 'Novo produto';
  $('botao-salvar').textContent = 'Cadastrar';
  $('botao-cancelar').hidden = true;
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const produto = {
    nome: $('nome').value,
    descricao: $('descricao').value,
    preco: Number($('preco').value),
  };
  const alterando = idEmEdicao !== null;
  $('botao-salvar').disabled = true;
  try {
    await api(alterando ? `/produtos/${idEmEdicao}` : '/produtos', {
      method: alterando ? 'PUT' : 'POST',
      body: JSON.stringify(produto),
    });
    limparFormulario();
    mostrarAviso(alterando ? 'Produto atualizado.' : 'Produto cadastrado.');
    await carregar();
  } catch (erro) {
    mostrarAviso(erro.message, 'erro');
  } finally {
    $('botao-salvar').disabled = false;
  }
});

async function excluir(produto) {
  if (!confirm(`Excluir o produto "${produto.nome}"?`)) return;
  try {
    await api(`/produtos/${produto.id}`, { method: 'DELETE' });
    if (idEmEdicao === produto.id) limparFormulario();
    mostrarAviso('Produto excluído.');
    await carregar();
  } catch (erro) {
    mostrarAviso(erro.message, 'erro');
  }
}

$('botao-cancelar').addEventListener('click', limparFormulario);
carregar();
