// Importation de PDF.js (doit être accessible via un import ou un script tag dans le HTML)
// Pour utiliser 'pdfjsLib' ici, vous devez vous assurer qu'il est disponible dans la portée globale
// soit via un import statique (si vous utilisez un bundler) ou via le CDN dans le HTML.
// En utilisant le CDN avec 'type="module"' dans le HTML, la librairie devrait être accessible.
// Nous allons déclarer la variable pour la rendre plus propre (en supposant que le CDN expose bien 'pdfjsLib').
// Si 'pdfjsLib' n'est pas globalement disponible, la ligne 'const pdfjsLib = window.pdfjsLib;' pourrait être nécessaire.

const pdfjsLib = window['pdfjs-dist/build/pdf'];
if (pdfjsLib) {
    // Configurez le chemin du worker pour PDF.js
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';
} else {
    console.error("PDF.js n'a pas été chargé correctement. Vérifiez le lien CDN dans listing.html.");
}

// Mappage des patterns de recherche aux unités d'affichage
const LINEUP_PATTERNS = {
    "ILLU MICKEY": "RetroList",
    "ILLU MINNIE": "CookieList",
    "ILLU DONALD": "WinterList",
    "ILLU PRINCESS": "BallroomList",
    "ILLU SANTA": "SantaList"
};

// --- Logique d'Extraction du PDF (Mise à jour) ---

/**
 * Lit le fichier PDF, le charge avec PDF.js, et extrait tout le texte.
 * @param {File} file - Le fichier PDF chargé par l'utilisateur.
 * @returns {Promise<string>} Le contenu textuel complet du PDF.
 */
async function readPDFContent(file) {
    if (!pdfjsLib) {
        throw new Error("Bibliothèque PDF.js non disponible.");
    }

    // 1. Lire le fichier comme un tableau d'octets (ArrayBuffer)
    const arrayBuffer = await file.arrayBuffer();

    // 2. Charger le document PDF
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    let fullText = '';
    
    // 3. Parcourir toutes les pages et extraire le texte
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        // Concaténer le texte, en utilisant un saut de ligne pour séparer les blocs de texte logiques
        fullText += textContent.items.map(item => item.str).join(' ') + '\n';
    }

    // Nettoyer les multiples espaces et retours à la ligne inutiles
    return fullText.replace(/(\s*\n\s*){2,}/g, '\n\n').trim();
}


// --- Logique d'Extraction des Données (Inchangée) ---

/**
 * Extrait les noms des personnes du texte du PDF en utilisant les patterns ILLU.
 * @param {string} text - Contenu textuel du PDF.
 * @returns {Object} Un objet où la clé est le pattern (ex: ILLU MICKEY) et la valeur est la liste des personnes.
 */
function extractLineup(text) {
    const results = {};
    const lines = text.split('\n');
    
    // Expression régulière pour capturer le pattern: 
    // commence par ILLU suivi du nom (MICKEY, DONALD, etc.), deux-points, puis capture tout ce qui suit.
    const regex = /^(ILLU\s(MICKEY|DONALD|MINNIE|SANTA|PRINCESS):\s*)(.*)$/im;
    
    for (const line of lines) {
        const match = line.trim().match(regex);
        
        if (match) {
            const patternKey = match[1].trim(); // ex: "ILLU MICKEY: "
            const patternName = match[2].trim(); // ex: "MICKEY"
            const peopleString = match[3].trim(); // ex: "MARIE, ANTOINE, JULIEN"
            
            // Nettoyer la chaîne et diviser par virgule (gère les espaces additionnels)
            const peopleList = peopleString.split(',')
                                         .map(name => name.trim())
                                         .filter(name => name.length > 0);
            
            // Stocker le résultat en utilisant le nom du pattern complet
            results[patternKey] = peopleList;
        }
    }
    return results;
}

/**
 * Affiche le line-up extrait dans les conteneurs HTML correspondants.
 * @param {Object} extractedData - Données extraites de extractLineup.
 */
function displayLineup(extractedData) {
    // Vider les conteneurs existants
    Object.values(LINEUP_PATTERNS).forEach(id => {
        const container = document.getElementById(id);
        if (container) container.innerHTML = '';
    });
    
    // Afficher les nouvelles données
    for (const [patternKey, peopleList] of Object.entries(extractedData)) {
        // Nettoyer la clé (ex: "ILLU MICKEY: " -> "ILLU MICKEY")
        const keyWithoutColon = patternKey.replace(':', '').trim(); 
        
        // Extraire le nom du personnage (ex: "ILLU MICKEY" -> "MICKEY")
        const characterName = keyWithoutColon.split(' ')[1]; 
        
        // Trouver l'ID du conteneur correspondant (ex: "MICKEY" -> "RetroList")
        const containerId = LINEUP_PATTERNS[keyWithoutColon];
        
        if (containerId) {
            const container = document.getElementById(containerId);
            
            if (peopleList.length > 0) {
                // Utiliser une liste non ordonnée pour une meilleure sémantique/structure
                const listHTML = '<ul>' + peopleList.map(name => `<li>${name}</li>`).join('') + '</ul>';
                container.innerHTML = listHTML;
            } else {
                container.innerHTML = '<p>Aucune personne assignée.</p>';
            }
        }
    }
    
    alert("Line-Up importé et affiché avec succès !");
}


// --- GESTION DES ÉVÉNEMENTS DOM ---

/**
 * Gère l'événement de changement sur l'input de fichier PDF.
 */
async function handlePDFUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    console.log(`Fichier sélectionné: ${file.name}`);
    
    try {
        // 1. Lire le texte du PDF en utilisant PDF.js
        const pdfText = await readPDFContent(file);
        
        // 2. Extraire les données selon le pattern
        const extractedData = extractLineup(pdfText);
        
        // 3. Afficher les résultats
        displayLineup(extractedData);
        
    } catch (error) {
        console.error("Erreur lors du traitement du fichier PDF:", error);
        alert(`Échec de l'importation du Line-Up. Erreur: ${error.message}.`);
    } finally {
        // Réinitialiser l'input file pour permettre un nouvel upload
        event.target.value = null;
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const importButton = document.getElementById('ImportLineupButton');
    const pdfInput = document.getElementById('pdfFileInput');
    
    if (importButton && pdfInput) {
        // 1. Ouvrir l'explorateur de fichiers lorsque le bouton est cliqué
        importButton.addEventListener('click', () => {
            pdfInput.click();
        });

        // 2. Traiter le fichier lorsque l'utilisateur en sélectionne un
        pdfInput.addEventListener('change', handlePDFUpload);
    }
    
    // Si vous prévoyez d'ajouter une fonction pour charger les totaux (compteurs), elle irait ici.
});