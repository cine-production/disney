/**
 * dialog.js
 * Gère l'affichage et la confirmation de la modale de données CSV.
 */

// Références globales pour la modale
export const dialog = document.getElementById('confirmationDialog');
const tableBody = document.querySelector('#csvDataTable tbody');
const confirmButton = document.getElementById('confirmImport');
const cancelButton = document.getElementById('cancelImport');

let resolveConfirmation; // Variable pour stocker la fonction resolve de la promesse

/**
 * Affiche la pop-up avec les données CSV et attend la confirmation de l'utilisateur.
 * @param {Array<Object>} dancersData - Tableau d'objets Danseur (incluant statusColor) à afficher.
 * @returns {Promise<boolean>} - Une promesse qui se résout à true si l'utilisateur confirme, false sinon.
 */
export function showConfirmationDialog(dancersData) {
    tableBody.innerHTML = ''; // Nettoyer la table

    // Remplir la table avec les données
    dancersData.forEach(dancer => {
        const row = tableBody.insertRow();
        
        // Appliquer la couleur de fond (Vert pour nouveau, Rouge pour existant)
        if (dancer.statusColor === 'green') {
            row.style.backgroundColor = '#d4edda'; // Vert très clair
            row.title = "Nouveau danseur - Sera ajouté";
        } else if (dancer.statusColor === 'red') {
            row.style.backgroundColor = '#f8d7da'; // Rouge très clair
            row.title = "Danseur existant - Ne sera pas ajouté";
        }

        row.insertCell().textContent = dancer.Noms;
        row.insertCell().textContent = dancer.CeintureCuir;
        row.insertCell().textContent = dancer.CeintureBedouin;
    });

    dialog.showModal();

    // Retourner une nouvelle promesse
    return new Promise((resolve) => {
        resolveConfirmation = resolve;
    });
}

// Gestion des événements de la modale
confirmButton.onclick = () => {
    dialog.close();
    if (resolveConfirmation) {
        resolveConfirmation(true);
    }
};

cancelButton.onclick = () => {
    dialog.close();
    if (resolveConfirmation) {
        resolveConfirmation(false);
    }
};