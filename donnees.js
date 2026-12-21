// Concours disponibles sur le site.
// Pour ajouter un concours : copier un bloc, mettre les pages dans sujets/<id>/ et la grille de réponses.
window.CONCOURS = [
  {
    id: "national-2025",
    titre: "Concours national 2025",
    date: "19 juillet 2025",
    langue: "Français",
    dureeMin: 120,
    eliminatoire: 3, // note < 3/20 dans une matière = éliminé (règle 2025)
    bareme: "officiel (points par question donnés par le ministère)",
    pages: 10,
    dossier: "sujets/national-2025",
    matieres: [
      { nom: "SVT", de: 1, a: 14, page: 2 },
      { nom: "Physique", de: 15, a: 28, page: 4 },
      { nom: "Chimie", de: 29, a: 42, page: 7 },
      { nom: "Maths", de: 43, a: 56, page: 9 },
    ],
    // Grille officielle (corrigé du ministère)
    reponses: "CCDBCCDEAEDBBA" + "DCAABCCABADCAD" + "DDCCBBCCEDEACA" + "CADBDBDCDBBAAC",
    points: [1,1,2,1.5,2,1.5,1,1,1,2,2,1,1,2,
             1,2,1,1,1,2,1,1,1.5,1,1.5,2.5,1.5,2,
             1,1,1,2,2,1,2,1,1.5,1.5,1.5,1.5,1.5,1.5,
             1,1,3,1,3,1,1,1,2,1,1,1,2,1],
  },
  {
    id: "national-2021",
    titre: "Concours national 2021",
    date: "juillet 2021",
    langue: "Français",
    dureeMin: 180,
    eliminatoire: 5, // note < 5/20 dans une matière = éliminé (règle 2021)
    bareme: "1 point par question (le barème officiel de 1 à 3 points n'a pas été publié)",
    pages: 24,
    dossier: "sujets/national-2021",
    matieres: [
      { nom: "SVT", de: 1, a: 20, page: 1 },
      { nom: "Physique", de: 21, a: 40, page: 9 },
      { nom: "Chimie", de: 41, a: 60, page: 14 },
      { nom: "Maths", de: 61, a: 80, page: 19 },
    ],
    reponses: "ABCABCBEEBEDACCDADDE" + "DBBADBAABDECEEEEECAB" + "DCADCEACECBCBDDBBCAE" + "BBDEBEEBDCACCEABBCDA",
    points: null, // 1 point chacune
  },
];
