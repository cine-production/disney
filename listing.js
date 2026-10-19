// listing.js

// -----------------------------------------------------------
// 🚨 FIREBASE (initialisé dans common.js, partagé entre les pages)
// -----------------------------------------------------------
import { collection, getDocs, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { db, archiveLineupFile, toast } from "./common.js";

const DANCERS_COLLECTION = 'dancers'; 
const LINEUP_DOC_ID = 'currentLineup';

// Déclaration de la variable pdfjsLib en accédant à la portée globale (window).
const pdfjsLib = window.pdfjsLib; 

// Stockage de la liste des danseurs/danseuses
let ALL_DANCERS = []; // Contient les objets complets { Noms: "NOM PRENOM", CeintureBedouin: "...", ... }

// -----------------------------------------------------------
// MAPPAGES ET CONFIGURATION RÔLES (Inchangé)
// -----------------------------------------------------------



const LINEUP_PATTERNS = {
    "ILLU MICKEY": "RetroList",
    "ILLU MINNIE": "CookieList",
    "ILLU DONALD": "WinterList",
    "ILLU PRINCESS": "BallroomList",
    "ILLU SANTA": "SantaList"
};

const SELECT_ROLE_MAP = {
    "MickeyG1_select": "ILLU MICKEY G1", "MickeyG2_select": "ILLU MICKEY G2", "MickeyG3_select": "ILLU MICKEY G3", "MickeyG4_select": "ILLU MICKEY G4", 
    "MickeyF1_select": "ILLU MICKEY F1", "MickeyF2_select": "ILLU MICKEY F2", "MickeyF3_select": "ILLU MICKEY F3", "MickeyF4_select": "ILLU MICKEY F4", 
    "DonaldG1_select": "ILLU DONALD G1", "DonaldG2_select": "ILLU DONALD G2", "DonaldG3_select": "ILLU DONALD G3", "DonaldG4_select": "ILLU DONALD G4", 
    "DonaldG5_select": "ILLU DONALD G5", "DonaldG6_select": "ILLU DONALD G6", "DonaldG7_select": "ILLU DONALD G7", "DonaldG8_select": "ILLU DONALD G8", 
    "MinnieF1_select": "ILLU MINNIE F1", "MinnieF2_select": "ILLU MINNIE F2", "MinnieF3_select": "ILLU MINNIE F3", "MinnieF4_select": "ILLU MINNIE F4", 
    "MinnieF5_select": "ILLU MINNIE F5", "MinnieF6_select": "ILLU MINNIE F6", "MinnieF7_select": "ILLU MINNIE F7", "MinnieF8_select": "ILLU MINNIE F8", 
    "SantaG1_select": "ILLU SANTA G1", "SantaG2_select": "ILLU SANTA G2", "SantaG3_select": "ILLU SANTA G3", "SantaG4_select": "ILLU SANTA G4", 
    "SantaF1_select": "ILLU SANTA F1", "SantaF2_select": "ILLU SANTA F2", "SantaF3_select": "ILLU SANTA F3", "SantaF4_select": "ILLU SANTA F4", 
    "PrincessG1_select": "ILLU PRINCESS G1", "PrincessG2_select": "ILLU PRINCESS G2", "PrincessG3_select": "ILLU PRINCESS G3", "PrincessG4_select": "ILLU PRINCESS G4", 
    "PrincessF1_select": "ILLU PRINCESS F1", "PrincessF2_select": "ILLU PRINCESS F2", "PrincessF3_select": "ILLU PRINCESS F3", "PrincessF4_select": "ILLU PRINCESS F4"
};

const ALL_JOB_TITLES = [
    "Guide CVJ XMAS 1", "MICKEY", "STITCH", "PINOCCHIO", "PLUTO", 
    "Conducteur CVJ XMAS 1", "GUIDE GYROPODE STEADISEG", 
    "ILLU MICKEY G1", "ILLU MICKEY G2", "ILLU MICKEY G3", "ILLU MICKEY G4", 
    "ILLU MICKEY F1", "ILLU MICKEY F2", "ILLU MICKEY F3", "ILLU MICKEY F4", 
    "STEADISEG 1", "STEADISEG 2", "STEADISEG 3", "STEADISEG 4", "STEADISEG 5", 
    "ILLU DONALD G1", "ILLU DONALD G2", "ILLU DONALD G3", "ILLU DONALD G4", 
    "ILLU DONALD G5", "ILLU DONALD G6", "ILLU DONALD G7", "ILLU DONALD G8", 
    "GOOFY", "MAX", "DAISY", "DONALD", 
    "Guide CVJ XMAS 3", "SCROOGE MCDUCK", "Conducteur CVJ XMAS 3", "Conducteur CVJ XMAS 2", 
    "ILLU MINNIE F1", "ILLU MINNIE F2", "ILLU MINNIE F3", "ILLU MINNIE F4", 
    "ILLU MINNIE F5", "ILLU MINNIE F6", "ILLU MINNIE F7", "ILLU MINNIE F8", 
    "CLARABELLE COW", "HORACE HORSECOLLAR", "CHIP", "DALE", "CLARICE", "MINNIE", 
    "PASTRY GIRL 1", "PASTRY GIRL 2", "GINGERBREAD 3 FLOAT", "GINGERBREAD 1", "GINGERBREAD 2", 
    "Guide CVJ XMAS 2", "WINNIE THE POOH", "PIGLET", "Guide CVJ XMAS 5", "SANTA CLAUS", 
    "ILLU SANTA G1", "ILLU SANTA G2", "ILLU SANTA G3", "ILLU SANTA G4", 
    "ILLU SANTA F1", "ILLU SANTA F2", "ILLU SANTA F3", "ILLU SANTA F4", 
    "TIGGER", "EEYORE", "TINKER BELL", "Conducteur CVJ XMAS 5", "Conducteur CVJ XMAS 4", 
    "Guide CVJ XMAS 4", 
    "ILLU PRINCESS G1", "ILLU PRINCESS G2", "ILLU PRINCESS G3", "ILLU PRINCESS G4", 
    "ILLU PRINCESS F1", "ILLU PRINCESS F2", "ILLU PRINCESS F3", "ILLU PRINCESS F4", 
    "ARIEL", "RAPUNZEL", "PRINCESS TIANA", "JASMINE", "SNOW WHITE", "CINDERELLA", "BELLE", 
    "MULAN", "AURORA", "FLORA SHOW", "MERRYWEATHER SHOW", "FAUNA SHOW", 
    "PORTE 1", "PORTE 2", "EAU/BARRIERE 1", "EAU/BARRIERE 2", 
    "ROPE (TAILLE 170 - 185 CM) 1", "ROPE (TAILLE 170 - 185 CM) 2"
];

const ILLU_ROLES_WITH_CODES = [
    "ILLU MICKEY G1", "ILLU MICKEY G2", "ILLU MICKEY G3", "ILLU MICKEY G4", "ILLU MICKEY F1", "ILLU MICKEY F2", "ILLU MICKEY F3", "ILLU MICKEY F4", 
    "ILLU DONALD G1", "ILLU DONALD G2", "ILLU DONALD G3", "ILLU DONALD G4", "ILLU DONALD G5", "ILLU DONALD G6", "ILLU DONALD G7", "ILLU DONALD G8", 
    "ILLU MINNIE F1", "ILLU MINNIE F2", "ILLU MINNIE F3", "ILLU MINNIE F4", "ILLU MINNIE F5", "ILLU MINNIE F6", "ILLU MINNIE F7", "ILLU MINNIE F8", 
    "ILLU SANTA G1", "ILLU SANTA G2", "ILLU SANTA G3", "ILLU SANTA G4", "ILLU SANTA F1", "ILLU SANTA F2", "ILLU SANTA F3", "ILLU SANTA F4", 
    "ILLU PRINCESS G1", "ILLU PRINCESS G2", "ILLU PRINCESS G3", "ILLU PRINCESS G4", 
    "ILLU PRINCESS F1", "ILLU PRINCESS F2", "ILLU PRINCESS F3", "ILLU PRINCESS F4"
];


// -----------------------------------------------------------
// 🔑 FONCTIONS UTILITAIRES DE FIREBASE (Inchangé)
// -----------------------------------------------------------

function getTodayDateString() {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0'); // Janvier est 0!
    const year = today.getFullYear();
    return `${day}/${month}/${year}`;
}

function updateDateDisplay(dateString) {
    const dateElement = document.getElementById('dateLineup');
    if (!dateElement) return;

    const todayDate = getTodayDateString();
    
    // Supprimer les classes précédentes
    dateElement.classList.remove('lineup-date-valid', 'lineup-date-stale');
    
    // Si dateString est vide, on laisse le texte par défaut sans couleur
    if (!dateString || dateString === '-- : --') {
        dateElement.textContent = "-- : --";
        return;
    }
    
    // Logique de comparaison
    if (dateString === todayDate) {
        // La date correspond à aujourd'hui -> VERT
        dateElement.textContent = `${dateString}`;
        dateElement.classList.add('lineup-date-valid');
        console.log(`[DATE CHECK] Line-Up du jour : ${dateString} (VALIDÉ)`);
    } else {
        // La date ne correspond pas à aujourd'hui -> ROUGE + Attention
        dateElement.textContent = `⚠️ ${dateString}`;
        dateElement.classList.add('lineup-date-stale');
        console.warn(`[DATE CHECK] Line-Up de la date : ${dateString}. La date d'aujourd'hui est : ${todayDate} (OBSOLÈTE)`);
    }
}

async function loadDancersFromFirebase() {
    try {
        const querySnapshot = await getDocs(collection(db, DANCERS_COLLECTION));
        
        ALL_DANCERS = querySnapshot.docs.map(doc => doc.data());
        
        ALL_DANCERS.sort((a, b) => a.Noms.localeCompare(b.Noms));
        
        console.log(`[FIREBASE] Danseurs chargés : ${ALL_DANCERS.length}`);
    } catch (error) {
        console.error("[FIREBASE] Erreur lors du chargement des danseurs/danseuses depuis Firebase:", error);
        ALL_DANCERS = [];
    }
}

function populateAllSelects() {
    const selectElements = document.querySelectorAll('.CostumerSelect');
    
    const dancers = ALL_DANCERS.filter(d => d.Noms && d.Noms.trim() !== '');

    selectElements.forEach(select => {
        select.innerHTML = ''; 

        const defaultOption = document.createElement('option');
        defaultOption.value = "";
        defaultOption.textContent = "--- Non Assigné ---";
        select.appendChild(defaultOption);

        dancers.forEach(dancer => {
            const fullName = dancer.Noms; 
            const option = document.createElement('option');
            option.value = fullName; 
            option.textContent = fullName; 
            select.appendChild(option);
        });

        // CET ÉCOUTEUR APPELLE MAINTENANT saveLineupState QUI FONCTIONNE CORRECTEMENT
        select.addEventListener('change', saveLineupState);
    });
}

/**
 * Sauvegarde l'état actuel des selects dans Firebase et met à jour les comptes.
 * @param {string|null|Event} param Peut être la date pure (string) si import PDF, 
 * ou l'objet Event si modification manuelle du Select.
 */
async function saveLineupState(param = null) {
    const importedDate = (typeof param === 'string') ? param : null;
    
    const lineupState = {};
    const selectElements = document.querySelectorAll('.CostumerSelect');

    selectElements.forEach(select => {
        lineupState[select.id] = select.value || ""; 
    });

    let dateToSave;
    
    if (importedDate) {
        // Cas 1 : Import PDF (la date pure est passée en argument)
        dateToSave = importedDate;
    } else {
        // Cas 2 : Modification manuelle (appelé par l'événement 'change').
        // On récupère la date pure actuellement affichée, en retirant les symboles
        const currentText = document.getElementById('dateLineup').textContent.trim();
        const dateMatch = currentText.match(/\d{2}\/\d{2}\/\d{4}/); // Regex pour extraire JJ/MM/AAAA
        dateToSave = dateMatch ? dateMatch[0] : '';
    }
    
    lineupState.date = dateToSave;

    try {
        await setDoc(doc(db, "lineup", LINEUP_DOC_ID), lineupState);
        console.log("[FIREBASE] État du Line-Up sauvegardé avec succès suite à une modification.");
        
        // 🎯 ÉTAPE CRUCIALE 1 : MISE À JOUR DU DÉCOMPTE DES COSTUMES
        updateCostumeCount(); 
        
        // ÉTAPE CRUCIALE 2 : MISE À JOUR DE L'AFFICHAGE DE LA DATE (avec les symboles)
        if (dateToSave) {
            updateDateDisplay(dateToSave);
        }

    } catch (error) {
        console.error("[FIREBASE] Erreur lors de la sauvegarde de l'état du Line-Up:", error);
    }
}

async function loadAndApplyLineupState() {
    try {
        const docSnap = await getDoc(doc(db, "lineup", LINEUP_DOC_ID));

        if (docSnap.exists()) {
            const savedState = docSnap.data();
            
            let loadedDate = '';
            
            for (const selectId in savedState) {
                if (selectId === 'date') { 
                    // 🎯 On stocke la date pure chargée de Firebase
                    loadedDate = savedState.date; 
                    console.log(`[FIREBASE] Date chargée : ${loadedDate}`);
                    continue; 
                }

                const select = document.getElementById(selectId);
                const savedValue = savedState[selectId];
                
                if (select) {
                    if (savedValue && Array.from(select.options).some(option => option.value === savedValue)) {
                        select.value = savedValue;
                    } else {
                        select.value = ""; 
                    }
                }
            }
            
            // 🎯 APPEL CRUCIAL : Une fois que tous les selects sont chargés,
            // on affiche la date et ses symboles. On passe la DATE PURE.
            updateDateDisplay(loadedDate);
            
            console.log("[FIREBASE] Line-Up chargé depuis la sauvegarde Firebase.");
        } else {
            console.log("[FIREBASE] Aucun état de Line-Up sauvegardé trouvé.");
            // Si rien n'est chargé, on peut initialiser l'affichage de la date à vide
            updateDateDisplay(''); 
        }
        updateCostumeCount(); 
    } catch (error) {
        console.error("[FIREBASE] Erreur lors du chargement de l'état du Line-Up:", error);
    }
}

// -----------------------------------------------------------
// 📊 LOGIQUE DE DÉCOMPTE DES CEINTURES (Inchangé)
// -----------------------------------------------------------

function updateCostumeCount() {
    const assignedDancerNames = new Set();
    const selectElements = document.querySelectorAll('.CostumerSelect');
    
    selectElements.forEach(select => {
        const dancerName = select.value;
        if (dancerName) {
            assignedDancerNames.add(dancerName);
        }
    });

    console.log("--- 🕵️ Liste des danseurs dans les SELECTS (uniques) ---");
    console.log(Array.from(assignedDancerNames).join(', '));
    console.log(`Total de personnes comptées: ${assignedDancerNames.size}`);
    console.log("---------------------------------------------------------");

    const count = {
        bedouin: { ROUGE: 0, VERT: 0 },
        cuir: { ORANGE: 0, JAUNE: 0, BLEU: 0, ROSE: 0, VIOLET: 0 }
    };
    
    console.log("--- 🎨 Détail des Costumes Comptabilisés ---");

    assignedDancerNames.forEach(name => {
        const dancerData = ALL_DANCERS.find(d => d.Noms === name);
        
        if (dancerData) {
            const bedouinColor = dancerData.CeintureBedouin ? dancerData.CeintureBedouin.toUpperCase() : '';
            const cuirColor = dancerData.CeintureCuir ? dancerData.CeintureCuir.toUpperCase() : '';
            
            if (count.bedouin.hasOwnProperty(bedouinColor)) {
                count.bedouin[bedouinColor]++;
            }

            if (count.cuir.hasOwnProperty(cuirColor)) {
                count.cuir[cuirColor]++;
            }
            
            console.log(`[COMPTE] ${name}: Bedouin=${bedouinColor || 'N/A'}, Cuir=${cuirColor || 'N/A'}`);
            
        } else {
            console.warn(`[ERREUR] ${name} est assigné mais n'a pas été trouvé dans ALL_DANCERS (Non compté).`);
        }
    });
    
    console.log("--- ✅ Fin du Compte ---");

    try {
        const totalDancers = assignedDancerNames.size;
        document.getElementById('CustomerTotalText').textContent = totalDancers;
        
        document.getElementById('CustomerBedouinRouge').textContent = count.bedouin.ROUGE;
        document.getElementById('CustomerBedouinVert').textContent = count.bedouin.VERT;
        
        document.getElementById('CuirOrangeText').textContent = count.cuir.ORANGE;
        document.getElementById('CuirJauneText').textContent = count.cuir.JAUNE;
        document.getElementById('CuirBleuText').textContent = count.cuir.BLEU;
        document.getElementById('CuirRoseText').textContent = count.cuir.ROSE;
        document.getElementById('CuirVioletText').textContent = count.cuir.VIOLET;

    } catch (e) {
        console.error("Erreur lors de la mise à jour des compteurs HTML. Vérifiez les IDs.", e);
    }
}


// -----------------------------------------------------------
// 🔄 LOGIQUE D'IMPORTATION PDF ET MISE À JOUR DES SELECTS (Inchangé)
// -----------------------------------------------------------

function extractNameDetails(fullName) {
    if (!fullName) return { lastName: '', firstName3Letters: '' };
    
    const cleaned = fullName.trim().toUpperCase();
    const parts = cleaned.split(/\s+/).filter(p => p.length > 0);

    if (parts.length === 0) return { lastName: '', firstName3Letters: '' };

    const lastName = parts[0]; 

    let firstName = '';
    for (let i = 1; i < parts.length; i++) {
        if (!/\d/.test(parts[i])) {
            firstName = parts[i];
            break; 
        }
    }

    const firstName3Letters = firstName.substring(0, 3);
    
    return { lastName, firstName3Letters };
}

function updateSelectsFromImport(roleToNameMap, lineupDate) {
    console.log("--- 📄 Démarrage de l'Importation PDF et Comparaison Firebase ---");
    const selectElements = document.querySelectorAll('.CostumerSelect');

    selectElements.forEach(select => {
        const roleId = select.id;                   
        const illuRole = SELECT_ROLE_MAP[roleId];   
        
        const extractedFullName = roleToNameMap[illuRole]; 

        select.value = ""; 

        if (extractedFullName) {
            
            const pdfDetails = extractNameDetails(extractedFullName);
            const extractedLastName = pdfDetails.lastName;
            const extractedFirstName3Letters = pdfDetails.firstName3Letters;
            
            console.log(`[RÔLE: ${illuRole}] PDF: "${extractedFullName}" (Nom: ${extractedLastName}, Prénom 3 lettres: ${extractedFirstName3Letters})`);

            const potentialMatches = ALL_DANCERS.filter(dancer => {
                const dancerDetails = extractNameDetails(dancer.Noms);
                return dancerDetails.lastName === extractedLastName;
            });
            
            let matchedDancer = null;
            
            if (potentialMatches.length === 1) {
                matchedDancer = potentialMatches[0];
                console.log(`  -> Match unique trouvé (par Nom de famille) : ${matchedDancer.Noms}`);
                
            } else if (potentialMatches.length > 1) {
                
                matchedDancer = potentialMatches.find(dancer => {
                    const dancerDetails = extractNameDetails(dancer.Noms);
                    return dancerDetails.firstName3Letters === extractedFirstName3Letters;
                });

                if (matchedDancer) {
                    console.log(`  -> Match multiple résolu (par Prénom): ${matchedDancer.Noms}`);
                } else {
                    console.warn(`  -> ⚠️ Échec de Match. Nom de famille "${extractedLastName}" trouvé ${potentialMatches.length} fois, mais pas de correspondance de prénom pour "${extractedFirstName3Letters}".`);
                }
                
            } else {
                console.warn(`  -> ⚠️ Échec de Match. Aucun danseur trouvé dans Firebase pour le Nom de famille: ${extractedLastName}.`);
            }


            if (matchedDancer) {
                select.value = matchedDancer.Noms; 
            }
        } else {
            console.log(`[RÔLE: ${illuRole}] Absent du PDF. Laisse le select vide.`);
        }
    });

    console.log("--- Fin de l'Importation PDF. Lancement de la Sauvegarde ---");
    saveLineupState(lineupDate);
}


// -----------------------------------------------------------
// LOGIQUE D'EXTRACTION PDF (Inchangé)
// -----------------------------------------------------------

async function readPDFContent(file) {
    const pdfjsLib = window.pdfjsLib;
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        let fullText = '';
        
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            fullText += textContent.items.map(item => item.str).join(' ') + ' ';
        }

        let cleanedText = fullText.replace(/[\u202F\u00A0\u200b]/g, ' '); 
        cleanedText = cleanedText.replace(/\s+/g, ' ').trim(); 
        
        return cleanedText;

    } catch (error) {
        console.error("[PDF] Erreur lors du traitement du document PDF:", error);
        throw new Error("Erreur PDF.js: Le traitement du document a échoué.");
    }
}

function extractLineup(text) {
    const roleToNameMap = {}; 
    let lineupDate = '';
    
    const upperCaseText = text.toUpperCase();

    const dateRegex = /\b\d{2}\/\d{2}\/\d{4}\b/;
    const dateMatch = upperCaseText.match(dateRegex);

    if (dateMatch) {
        lineupDate = dateMatch[0];
        console.log(`[DATE] Date du Line-Up extraite: ${lineupDate}`);
    } else {
        console.warn("[DATE] Aucune date trouvée dans le format JJ/MM/AAAA.");
    }

    const illuRolesPattern = ILLU_ROLES_WITH_CODES
        .map(r => r.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'))
        .join('|');
    
    const lookaheadTitles = ALL_JOB_TITLES
        .map(r => r.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'));
    const lookaheadPattern = lookaheadTitles.join('|');
    
    const regex = new RegExp(`(${illuRolesPattern})\\s*([A-ZÉÈÀÛÜ\\'\\s,.-]+?)(?=$|${lookaheadPattern})`, 'g');
    
    let match;

    while ((match = regex.exec(upperCaseText)) !== null) {
        
        const jobTitleRaw = match[1].trim().replace(/\s+/g, ' '); 
        const fullCapturedName = match[2].trim();              
        
        if (/\d/.test(fullCapturedName)) { 
            continue; 
        }
        
        const parts = fullCapturedName.split(',')
                                     .map(p => p.trim())
                                     .filter(p => p.length > 0);
        
        if (parts.length >= 1) {
            const cleanedName = parts.join(' ').trim();
            
            if (cleanedName.length > 3) {
                roleToNameMap[jobTitleRaw] = cleanedName;
            }
        }
    }
    
    const displayLists = {};
    Object.keys(LINEUP_PATTERNS).forEach(prefix => {
        displayLists[prefix] = [];
    });
    
    for (const [role, name] of Object.entries(roleToNameMap)) {
        const prefixMatch = role.match(/(ILLU\s(MICKEY|DONALD|MINNIE|PRINCESS|SANTA))/);
        if (prefixMatch) {
            displayLists[prefixMatch[0]].push(name);
        }
    }
    
    return {
        roleToNameMap: roleToNameMap,
        displayLists: displayLists,
        lineupDate: lineupDate
    };
}

function displayLineup(displayLists) {
    Object.values(LINEUP_PATTERNS).forEach(id => {
        const container = document.getElementById(id);
        if (container) container.innerHTML = '';
    });
    
    for (const [patternKey, peopleList] of Object.entries(displayLists)) {
        const containerId = LINEUP_PATTERNS[patternKey];
        
        if (containerId) {
            const container = document.getElementById(containerId);
            
            if (peopleList.length > 0) {
                const uniquePeople = Array.from(new Set(peopleList));
                const listHTML = '<ul>' + uniquePeople.map(name => `<li>${name}</li>`).join('') + '</ul>';
                container.innerHTML = listHTML;
            } else {
                container.innerHTML = '<p>Aucune personne assignée.</p>';
            }
        }
    }
    
    alert("Line-Up importé et affiché avec succès !");
}


async function handlePDFUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (ALL_DANCERS.length === 0) {
        alert("Veuillez attendre que la liste des danseurs/danseuses soit chargée depuis Firebase.");
        return;
    }
    
    try {
        console.log("[PDF] Lecture du fichier PDF...");
        const pdfText = await readPDFContent(file);
        
        const { roleToNameMap, displayLists, lineupDate } = extractLineup(pdfText);
        
        updateSelectsFromImport(roleToNameMap, lineupDate); 
        
        displayLineup(displayLists); 

        // Sauvegarde du fichier dans les archives (visible dans la page Suivi)
        try {
            await archiveLineupFile(file, lineupDate);
            toast('Line-up sauvegardé dans la page Suivi');
        } catch (archiveError) {
            console.error("[ARCHIVE] Échec de la sauvegarde du fichier:", archiveError);
            toast(`Line-up importé, mais non archivé : ${archiveError.message}`, 'err');
        }
        
    } catch (error) {
        console.error("Erreur lors du traitement du fichier PDF:", error);
        alert(`Échec de l'importation du Line-Up. Erreur: ${error.message}.`);
    } finally {
        event.target.value = null;
    }
}

// -----------------------------------------------------------
// 🔎 NOUVEAU : LOGIQUE DE RECHERCHE
// -----------------------------------------------------------

/**
 * Gère la recherche de danseur/euse dans tous les selects et applique la surbrillance.
 */
function handleDancerSearch(event) {
    // Convertit la recherche en majuscules pour une comparaison insensible à la casse
    const searchTerm = event.target.value.trim().toUpperCase();
    const selectElements = document.querySelectorAll('.CostumerSelect');
    
    // Si le champ de recherche est vide, on retire toutes les surbrillances et on s'arrête
    if (searchTerm === "") {
        selectElements.forEach(select => {
            select.classList.remove('highlight-select');
        });
        return;
    }

    // Parcourir tous les selects
    selectElements.forEach(select => {
        const selectedDancerName = select.value.toUpperCase(); // Nom complet dans le select
        
        // Vérifie si le nom sélectionné (valeur) contient le terme de recherche
        if (selectedDancerName.includes(searchTerm)) {
            // Le danseur/euse est trouvé, on ajoute la classe de surbrillance
            select.classList.add('highlight-select');
        } else {
            // Le danseur/euse n'est pas celui recherché, on retire la classe
            select.classList.remove('highlight-select');
        }
    });
}


// -----------------------------------------------------------
// 🏁 INITIALISATION DOM
// -----------------------------------------------------------

document.addEventListener('DOMContentLoaded', async () => {
    
    await loadDancersFromFirebase();

    populateAllSelects();

    await loadAndApplyLineupState();

    const importButton = document.getElementById('ImportLineupButton');
    const pdfInput = document.getElementById('pdfFileInput');
    const searchInput = document.getElementById('dancerSearchInput'); // Récupération du nouvel input
    
    if (importButton && pdfInput) {
        importButton.addEventListener('click', () => {
            pdfInput.click();
        });

        pdfInput.addEventListener('change', handlePDFUpload);
    }
    
    // AJOUT DE L'ÉCOUTEUR POUR LA BARRE DE RECHERCHE
    if (searchInput) {
        searchInput.addEventListener('input', handleDancerSearch);
    }

    if (typeof startGifRotation === "function") startGifRotation();
});