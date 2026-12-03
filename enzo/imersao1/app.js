// Função auxiliar para remover acentos e padronizar em minúsculas
function normalizarTexto(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Função auxiliar para montar o HTML de cada card (evita código duplicado)
function criarCardJogo(dado) {
  return `
        <div class="item-resultado">
            <h2>
                <a href="${dado.link}" target="_blank" rel="noopener noreferrer">${dado.titulo}</a>
            </h2>
            <p class="descricao-meta">${dado.descricao}</p>
            <a href="${dado.link}" target="_blank" rel="noopener noreferrer">Mais informações</a>
        </div>
    `;
}

function pesquisar() {
  const section = document.getElementById("resultados-pesquisa");
  const campoPesquisa = document.getElementById("campo-pesquisa").value.trim();

  if (!campoPesquisa) {
    section.innerHTML =
      "<p>Nada foi encontrado. Você precisa digitar o nome de um jogo ou de algo relacionado.</p>";
    return;
  }

  const termo = normalizarTexto(campoPesquisa);

  // Filtra os jogos: retorna tudo se digitou "lista" OU se o termo bater com título, descrição ou tags
  const jogosFiltrados = dados.filter((dado) => {
    if (termo === "lista") return true;

    const titulo = normalizarTexto(dado.titulo);
    const descricao = normalizarTexto(dado.descricao);
    const tags = normalizarTexto(dado.tags);

    return (
      titulo.includes(termo) ||
      descricao.includes(termo) ||
      tags.includes(termo)
    );
  });

  // Se nenhum jogo passou no filtro
  if (jogosFiltrados.length === 0) {
    section.innerHTML = "<p>Nada foi encontrado.</p>";
    return;
  }

  // Transforma a lista filtrada em HTML e exibe na tela
  section.innerHTML = jogosFiltrados.map(criarCardJogo).join("");
}

document.getElementById("form-pesquisa").addEventListener("submit", (event) => {
    event.preventDefault(); // Evita que a página recarregue ao enviar o formulário
    pesquisar();
});

  
