// Configuration Firebase et Firestore
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-analytics.js";
import { getFirestore, collection, getDocs, setDoc, doc, updateDoc, deleteDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { showConfirmationDialog } from "./dialog.js"; 

// Votre configuration Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBmcCZB3Nrohxl3OWMolTAMSg_P1wNVV0g",
    authDomain: "phuic-7db7b.firebaseapp.com",
    databaseURL: "https://phuic-7db7b-default-rtdb.firebaseio.com",
    projectId: "phuic-7db7b",
    storageBucket: "phuic-7db7b.firebasestorage.app",
    messagingSenderId: "657915171663",
    appId: "1:657915171663:web:07caba395aaec597fa2b3a",
    measurementId: "G-7MFCBQ6TEN"
};

// Initialisation Firebase et Firestore
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getFirestore(app);
const DANCERS_COLLECTION = 'dancers'; // Nom de la collection dans Firestore

// Stockage global des danseurs
let existingDancersKeys = new Set(); 
let allDancersData = []; 

// Stockage temporaire pour l'import CSV en cours (pour la sélection manuelle)
let currentCSVDataLines = []; 
let currentCSVHeaderLine = [];

/**
 * Crée une clé normalisée pour l'ID du document Firestore.
 * @param {string} name - Nom du danseur.
 * @returns {string} Clé Firestore normalisée.
 */
function getFirestoreKey(name) {
    return name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Génère le bloc HTML pour un danseur.
 * @param {object} dancer - Données du danseur.
 * @returns {string} Le bloc HTML.
 */
function createDancerBlockHTML(dancer) {
    const { Noms, CeintureBedouin, CeintureCuir, docId } = dancer;

    const colorMap = {
        'ORANGE': 'Orange', 'JAUNE': 'Jaune', 'BLEU': 'Bleu', 'ROSE': 'Rose', 'VIOLET': 'Violet'
    };
    const normalizedCuirColor = CeintureCuir.toUpperCase();
    const displayCuirColor = colorMap[normalizedCuirColor] || 'Inconnu';

    const normalizedBedouinColor = CeintureBedouin.toUpperCase();
    const bedouinId = (normalizedBedouinColor === 'VERT' || normalizedBedouinColor === 'VERTE' || normalizedBedouinColor === 'ROUGE') ? normalizedBedouinColor : 'GRAY'; 
    const cuirId = normalizedCuirColor; 

    const dancerHTML = `
        <div class="BlockPerformer" data-doc-id="${docId}"> 
            <div class="headerBlockPerformer">
                <h3 class="NameCostumer" title="${Noms}">${Noms}</h3>
                <div>
                    <button class="editCostumerBtn" data-doc-id="${docId}"> 
                        <span>
                            <img src="person_edit_24dp_004AAD_FILL0_wght400_GRAD0_opsz24.svg" alt="Modifier">
                        </span>
                    </button>
                    <button class="deleteCostumerBtn" data-doc-id="${docId}"> 
                        <span>
                            <img src="delete_forever_24dp_BB271A_FILL0_wght400_GRAD0_opsz24.svg" alt="Supprimer">
                        </span>
                    </button>
                </div>
            </div>
            <div class="CircleColorPerformer">
                <div class="bedouin">
                    <p>Bedouin</p>
                    <div class="Circle" title="${bedouinId}" id="${bedouinId}"></div>
                </div>
                <div class="cuir">
                    <p>Cuir</p>
                    <div class="Circle" title="${cuirId}" id="${cuirId}"></div>
                    <p class="TextDescCuir">${displayCuirColor}</p>
                </div>
            </div>
        </div>
    `;
    return dancerHTML;
}

/**
 * Affiche la liste des danseurs dans le conteneur.
 * @param {Array} dancersToRender - Liste des objets danseur à afficher.
 */
function renderDancers(dancersToRender) {
    const container = document.getElementById('dancersContainer');
    container.innerHTML = ''; 

    dancersToRender.forEach(dancer => {
        const dancerHTML = createDancerBlockHTML(dancer);
        container.insertAdjacentHTML('beforeend', dancerHTML);
    });

    attachDancerEventListeners();
}

/**
 * Attache les écouteurs d'événements (Modifier/Supprimer) aux boutons d'action.
 */
function attachDancerEventListeners() {
    const editButtons = document.querySelectorAll('.editCostumerBtn');
    const deleteButtons = document.querySelectorAll('.deleteCostumerBtn');

    editButtons.forEach(button => {
        button.removeEventListener('click', (e) => handleEditClick(e.currentTarget.getAttribute('data-doc-id')));
        button.addEventListener('click', (e) => handleEditClick(e.currentTarget.getAttribute('data-doc-id')));
    });

    deleteButtons.forEach(button => {
        button.removeEventListener('click', (e) => handleDeleteClick(e.currentTarget.getAttribute('data-doc-id')));
        button.addEventListener('click', (e) => handleDeleteClick(e.currentTarget.getAttribute('data-doc-id')));
    });
}

/**
 * Charge tous les danseurs depuis Firestore et met à jour la liste globale.
 */
async function loadDancers() {
    existingDancersKeys.clear(); 
    allDancersData = []; 

    try {
        const querySnapshot = await getDocs(collection(db, DANCERS_COLLECTION));
        
        if (querySnapshot.empty) {
            console.log("Aucun danseur trouvé dans Firestore.");
            renderDancers([]);
            return;
        }

        querySnapshot.forEach((doc) => {
            const dancer = { ...doc.data(), docId: doc.id }; 
            allDancersData.push(dancer);
            existingDancersKeys.add(doc.id); 
        });

        renderDancers(allDancersData);

    } catch (error) {
        console.error("Erreur lors du chargement des danseurs depuis Firestore : ", error);
    }
}

/**
 * Filtre les danseurs affichés en fonction de la saisie de l'utilisateur.
 */
function filterDancers() {
    const searchInput = document.querySelector('.SearchCostumer');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    
    if (searchTerm === '') {
        renderDancers(allDancersData); 
        return;
    }

    const filteredDancers = allDancersData.filter(dancer => {
        const nameMatch = dancer.Noms.toLowerCase().includes(searchTerm);
        const bedouinMatch = dancer.CeintureBedouin.toLowerCase().includes(searchTerm);
        const cuirMatch = dancer.CeintureCuir.toLowerCase().includes(searchTerm);
        
        return nameMatch || bedouinMatch || cuirMatch;
    });

    renderDancers(filteredDancers);
}

// -----------------------------------------------------------------------
// --- LOGIQUE CRUD (CREATE/UPDATE/DELETE)
// -----------------------------------------------------------------------

/**
 * Enregistre un danseur individuel dans Firestore (Ajout).
 */
async function saveDancerToFirestore(dancerData, isNew) {
    const firestoreDocId = getFirestoreKey(dancerData.Noms); 
    const docRef = doc(db, DANCERS_COLLECTION, firestoreDocId);
    
    if (!isNew) {
        alert(`Le danseur ${dancerData.Noms} est déjà présent dans la base de données.`);
        return false;
    }

    try {
        await setDoc(docRef, dancerData);
        alert(`Le danseur ${dancerData.Noms} a été enregistré avec succès !`);
        loadDancers(); 
        return true;
    } catch (error) {
        console.error("Erreur lors de l'enregistrement du danseur : ", error);
        alert(`Erreur lors de l'enregistrement du danseur ${dancerData.Noms}.`);
        return false;
    }
}

/**
 * Met à jour les données d'un danseur dans Firestore (Modification).
 */
async function updateDancerInFirestore(docId, newData) {
    const docRef = doc(db, DANCERS_COLLECTION, docId);

    try {
        await updateDoc(docRef, newData);
        alert(`Le danseur ${newData.Noms} a été mis à jour avec succès !`);
        loadDancers(); 
        return true;
    } catch (error) {
        console.error("Erreur lors de la mise à jour du danseur : ", error);
        alert(`Erreur lors de la mise à jour du danseur ${newData.Noms}.`);
        return false;
    }
}

/**
 * Supprime un danseur de Firestore (Suppression).
 */
async function deleteDancerFromFirestore(docId, name) {
    const docRef = doc(db, DANCERS_COLLECTION, docId);

    try {
        await deleteDoc(docRef);
        alert(`Le danseur ${name} a été supprimé avec succès !`);
        loadDancers(); 
    } catch (error) {
        console.error("Erreur lors de la suppression du danseur : ", error);
        alert(`Erreur lors de la suppression du danseur ${name}.`);
    }
}

/**
 * Gère le clic sur le bouton Supprimer.
 */
function handleDeleteClick(docId) {
    const block = document.querySelector(`.BlockPerformer[data-doc-id="${docId}"]`);
    const dancerName = block ? block.querySelector('.NameCostumer').textContent : 'ce danseur';

    if (confirm(`Êtes-vous sûr de vouloir supprimer ${dancerName} ? Cette action est irréversible.`)) {
        deleteDancerFromFirestore(docId, dancerName);
    }
}

/**
 * Gère le clic sur le bouton Modifier et pré-remplit la modale.
 */
async function handleEditClick(docId) {
    const editDialog = document.getElementById('editDancerDialog');
    const docRef = doc(db, DANCERS_COLLECTION, docId);

    try {
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const dancer = docSnap.data();
            
            document.getElementById('editDancerId').value = docId;
            document.getElementById('editDancerName').value = dancer.Noms;
            document.getElementById('editBedouinColor').value = dancer.CeintureBedouin.toUpperCase();
            document.getElementById('editCuirColor').value = dancer.CeintureCuir.toUpperCase();

            editDialog.showModal();
        } else {
            alert("Erreur: Danseur non trouvé.");
        }
    } catch (error) {
        console.error("Erreur lors de la récupération des données pour modification : ", error);
    }
}

/**
 * Gère l'enregistrement de la modification.
 */
function handleEditSubmit(event) {
    event.preventDefault(); 
    
    const docId = document.getElementById('editDancerId').value;
    const dancerName = document.getElementById('editDancerName').value.trim();
    const bedouinColor = document.getElementById('editBedouinColor').value;
    const cuirColor = document.getElementById('editCuirColor').value;
    
    if (!dancerName) {
        alert("Le nom est obligatoire.");
        return;
    }

    const updatedData = {
        Noms: dancerName,
        CeintureBedouin: bedouinColor,
        CeintureCuir: cuirColor
    };

    updateDancerInFirestore(docId, updatedData).then(success => {
        if (success) {
            document.getElementById('editDancerDialog').close();
        }
    });
}

/**
 * Gère l'ajout d'un danseur individuel.
 */
function handleAddDancer(event) {
    event.preventDefault(); 
    
    const dancerName = document.getElementById('dancerName').value.trim();
    const bedouinColor = document.getElementById('bedouinColor').value;
    const cuirColor = document.getElementById('cuirColor').value;
    
    if (!dancerName) {
        alert("Le nom est obligatoire.");
        return;
    }

    const key = getFirestoreKey(dancerName);
    const isNew = !existingDancersKeys.has(key);
    
    const newDancerData = {
        Noms: dancerName,
        CeintureBedouin: bedouinColor,
        CeintureCuir: cuirColor
    };

    saveDancerToFirestore(newDancerData, isNew).then(success => {
        if (success) {
            document.getElementById('addDancerDialog').close();
            document.getElementById('addDancerForm').reset(); 
        }
    });
}

// -----------------------------------------------------------------------
// --- LOGIQUE IMPORT CSV AVEC VÉRIFICATION D'EN-TÊTE
// -----------------------------------------------------------------------

/**
 * Enregistre les NOUVELLES données du CSV (Batch).
 */
async function saveNewDancersToFirestore(newDancersData) {
    const batchPromises = [];

    newDancersData.forEach(dancerData => {
        const firestoreDocId = getFirestoreKey(dancerData.Noms); 
        const docRef = doc(db, DANCERS_COLLECTION, firestoreDocId);
        
        const dataToSave = {
            Noms: dancerData.Noms,
            CeintureCuir: dancerData.CeintureCuir,
            CeintureBedouin: dancerData.CeintureBedouin
        };
        batchPromises.push(setDoc(docRef, dataToSave)); 
    });

    try {
        await Promise.all(batchPromises);
        alert(`${newDancersData.length} nouveaux danseurs ont été enregistrés avec succès dans Firestore !`);
        loadDancers(); 
    } catch (error) {
        console.error("Erreur lors de l'enregistrement des danseurs dans Firestore : ", error);
        alert("Erreur lors de l'enregistrement des danseurs.");
    }
}

/**
 * Traite les données CSV après détermination des indices de colonne.
 */
async function processCSVData(columnIndices) {
    const { colNameIndex, colCuirIndex, colBedouinIndex } = columnIndices;
    
    const dancersDataWithStatus = []; 
    const requiredLength = Math.max(colNameIndex, colCuirIndex, colBedouinIndex) + 1;


    currentCSVDataLines.forEach(line => {
        const values = line.split(',').map(v => v.trim());
        
        // Vérifie si la ligne contient suffisamment de colonnes et si la colonne 'Noms' n'est pas vide
        if (values.length >= requiredLength && values[colNameIndex]) { 
            
            const dancerName = values[colNameIndex]; 
            const cuir = values[colCuirIndex].toUpperCase(); 
            const bedouin = values[colBedouinIndex].toUpperCase(); 
            
            const key = getFirestoreKey(dancerName);
            const isExisting = existingDancersKeys.has(key);
            
            dancersDataWithStatus.push({
                Noms: dancerName,
                CeintureCuir: cuir,
                CeintureBedouin: bedouin,
                isNew: !isExisting, 
                statusColor: isExisting ? 'red' : 'green'
            });
        }
    });

    if (dancersDataWithStatus.length === 0) {
        alert("Le fichier CSV ne contient aucune donnée de danseur valide après la sélection des colonnes.");
        return;
    }

    const confirmed = await showConfirmationDialog(dancersDataWithStatus);

    if (confirmed) {
        const newDancersToSave = dancersDataWithStatus.filter(d => d.isNew);
        
        if (newDancersToSave.length > 0) {
            await saveNewDancersToFirestore(newDancersToSave);
        } else {
            alert("Aucun nouveau danseur à enregistrer. Tous sont déjà présents.");
        }
    }
}


/**
 * Gère le téléchargement et la vérification initiale du CSV.
 */
function uploadCSV(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async function(e) {
        const text = e.target.result;
        const allLines = text.split('\n').filter(line => line.trim() !== '');
        
        if (allLines.length < 3) {
            alert("Le fichier CSV doit contenir au moins 3 lignes (2 d'en-tête et 1 de données).");
            event.target.value = null; 
            return;
        }

        // Ligne 2 (index 1) contient les titres
        const headerLine2 = allLines[1]; 
        
        // Stockage des lignes de données (à partir de la ligne 3, donc slice(2))
        currentCSVDataLines = allLines.slice(2);
        currentCSVHeaderLine = headerLine2.split(',').map(v => v.trim()); 

        // Indices attendus (0-based)
        const EXPECTED_NAME_INDEX = 0;
        const EXPECTED_CUIR_INDEX = 5;
        const EXPECTED_BEDOUIN_INDEX = 6;
        
        // Noms de colonnes attendus (trim et case-insensitive)
        const EXPECTED_NAME = 'NOMS';
        const EXPECTED_CUIR = 'CEINTURE CUIR';
        const EXPECTED_BEDOUIN_PARTIAL = 'CEINTURE BEDOUIN'.substring(0, 10); // Pour tolérer Beduoin

        let headerValues = currentCSVHeaderLine;

        // Vérification de la conformité
        const isConform = headerValues.length > EXPECTED_BEDOUIN_INDEX && 
                          headerValues[EXPECTED_NAME_INDEX].trim().toUpperCase() === EXPECTED_NAME &&
                          headerValues[EXPECTED_CUIR_INDEX].trim().toUpperCase() === EXPECTED_CUIR &&
                          headerValues[EXPECTED_BEDOUIN_INDEX].trim().toUpperCase().includes(EXPECTED_BEDOUIN_PARTIAL);

        if (isConform) {
            // Cas 1: Conformité, procéder directement
            const columnIndices = {
                colNameIndex: EXPECTED_NAME_INDEX,
                colCuirIndex: EXPECTED_CUIR_INDEX,
                colBedouinIndex: EXPECTED_BEDOUIN_INDEX
            };
            await processCSVData(columnIndices);
            event.target.value = null; 
        } else {
            // Cas 2: Non-conformité, ouvrir la modale de sélection manuelle
            
            const dialog = document.getElementById('columnSelectionDialog');
            const previewDiv = document.getElementById('csvHeaderPreview');
            
            // Afficher l'en-tête pour aider l'utilisateur
            previewDiv.innerHTML = '<strong>Ligne des en-têtes (index et valeur) :</strong><br>';
            headerValues.forEach((val, index) => {
                previewDiv.innerHTML += `[${index}] <strong>${val}</strong> | `;
            });

            // Pré-remplir avec les valeurs par défaut
            document.getElementById('colNameIndex').value = EXPECTED_NAME_INDEX;
            document.getElementById('colCuirIndex').value = EXPECTED_CUIR_INDEX;
            document.getElementById('colBedouinIndex').value = EXPECTED_BEDOUIN_INDEX;

            dialog.showModal();
        }
        
    };

    reader.readAsText(file);
}

/**
 * Gère la soumission du formulaire de sélection manuelle des colonnes.
 */
function handleColumnSelectionSubmit(event) {
    event.preventDefault(); 

    const colNameIndex = parseInt(document.getElementById('colNameIndex').value, 10);
    const colCuirIndex = parseInt(document.getElementById('colCuirIndex').value, 10);
    const colBedouinIndex = parseInt(document.getElementById('colBedouinIndex').value, 10);
    
    const maxIndex = Math.max(colNameIndex, colCuirIndex, colBedouinIndex);
    if (maxIndex >= currentCSVHeaderLine.length) {
        alert("Attention : L'un des indices de colonne est invalide (dépasse le nombre de colonnes dans le fichier CSV). Veuillez vérifier.");
        return;
    }

    const columnIndices = { colNameIndex, colCuirIndex, colBedouinIndex };
    
    document.getElementById('columnSelectionDialog').close();
    
    processCSVData(columnIndices);
    
    // Réinitialiser l'input file
    document.getElementById('csvFileInput').value = null;
}


// -----------------------------------------------------------------------
// --- GESTION DES ÉVÉNEMENTS DOM
// -----------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    // Éléments des modales et formulaires
    const addDancerDialog = document.getElementById('addDancerDialog');
    const editDancerDialog = document.getElementById('editDancerDialog'); 
    const columnSelectionDialog = document.getElementById('columnSelectionDialog');
    
    const addDancerForm = document.getElementById('addDancerForm');
    const editDancerForm = document.getElementById('editDancerForm'); 
    const columnSelectionForm = document.getElementById('columnSelectionForm');

    // Boutons de contrôle et d'annulation
    const addDancerButton = document.getElementById('AddDancerButton');
    const excelButton = document.getElementById('AddDancerExcelButton');
    const fileInput = document.getElementById('csvFileInput');
    const searchInput = document.querySelector('.SearchCostumer');
    const cancelAddDancer = document.getElementById('cancelAddDancer');
    const cancelEditDancer = document.getElementById('cancelEditDancer'); 
    const cancelColumnSelection = document.getElementById('cancelColumnSelection');

    // Événement de recherche
    if (searchInput) {
        searchInput.addEventListener('input', filterDancers);
    }

    // Ajout individuel
    if (addDancerButton) {
        addDancerButton.addEventListener('click', () => { addDancerDialog.showModal(); });
    }
    if (cancelAddDancer) {
        cancelAddDancer.addEventListener('click', () => { addDancerDialog.close(); });
    }
    if (addDancerForm) {
        addDancerForm.addEventListener('submit', handleAddDancer);
    }

    // Modification
    if (cancelEditDancer) {
        cancelEditDancer.addEventListener('click', () => { editDancerDialog.close(); });
    }
    if (editDancerForm) {
        editDancerForm.addEventListener('submit', handleEditSubmit);
    }
    
    // Import CSV
    if (excelButton && fileInput) {
        excelButton.addEventListener('click', () => { fileInput.click(); });
        fileInput.addEventListener('change', uploadCSV);
    }

    // Gestion de la sélection manuelle
    if (columnSelectionForm) {
        columnSelectionForm.addEventListener('submit', handleColumnSelectionSubmit);
    }

    if (cancelColumnSelection) {
        cancelColumnSelection.addEventListener('click', () => {
            columnSelectionDialog.close();
            document.getElementById('csvFileInput').value = null;
        });
    }

    // Chargement initial
    if (document.getElementById('dancersContainer')) {
        loadDancers();
    }
});