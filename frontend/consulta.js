const $ = (id) => document.getElementById(id);

$('form-consulta').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  $('resultado').hidden = true;
  $('aviso').hidden = true;
  try {
    const p = await api(`/produtos/${encodeURIComponent($('id').value)}`);
    $('r-id').textContent = p.id;
    $('r-nome').textContent = p.nome;
    $('r-descricao').textContent = p.descricao || '-';
    $('r-preco').textContent = formatarPreco(p.preco);
    $('resultado').hidden = false;
  } catch (erro) {
    mostrarAviso(erro.message, 'erro');
  }
});
