# Processos Pessoais — estrutura do projeto

App separado que mostra SÓ os processos pessoais (`classification === "pessoal"`). Nasceu do Livro de Processos (repo admpomerode-rgb/livro-de-processos) e usa o MESMO projeto Firebase (livro-de-processos-742e4), o mesmo login e o mesmo Firestore. Site de hosting próprio: `processos-pessoais-vk` (firebase.json).

- `workflow-app-firestore.jsx`: app principal. Aqui `visibleProcessos` já vem filtrado só com pessoais; todo processo novo é criado como pessoal.
- `ui-shared.js`, `secondary-views.jsx`, `firestore-data-layer.js`: iguais ao Livro de Processos.
- Push na `main` publica sozinho (`.github/workflows`), precisa do segredo `FIREBASE_SERVICE_ACCOUNT_LIVRO_DE_PROCESSOS_742E4` no repositório.
- O repositório é público: não colocar segredos aqui.
- Conferência rápida: `npm run build`.
