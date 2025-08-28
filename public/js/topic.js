const API_BASE = '/api';
if (Notification.permission === "default") {
    Notification.requestPermission();
}

const socket = io();

let currentUser = null;
let currentTopic = null;
let currentVoteData = null;

document.addEventListener('DOMContentLoaded', function () {

    const container = document.getElementById('voteOptions');
    // vote option socket
    socket.on("voteOption:created", (option) => {
        const likes = option.votes.filter(v => v.type === 'like');
        const dislikes = option.votes.filter(v => v.type === 'dislike');
        const userVote = option.votes.find(v => v.userId === currentUser.id);

        container.innerHTML += `
            <div class="bg-white rounded-xl shadow-sm border p-6">
                <div class="flex justify-between items-start mb-4">
                    <h4 class="text-lg font-semibold text-gray-900">${option.label}</h4>
                    <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                        Par ${option.creator.name}
                    </span>
                </div>
                
                <!-- Vote buttons and counts -->
                <div class="flex items-center space-x-4 mb-6">
                    <button 
                        onclick="showVoteConfirmation('${option.id}', 'like')"
                        class="flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${userVote?.type === 'like'
                ? 'bg-green-100 text-green-700 border border-green-200'
                : 'bg-gray-100 hover:bg-green-50 text-gray-700 hover:text-green-700'
            }"
                    >
                        <i class="fas fa-thumbs-up"></i>
                        <span>${likes.length}</span>
                    </button>
                    
                    <button 
                        onclick="showVoteConfirmation('${option.id}', 'dislike')"
                        class="flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${userVote?.type === 'dislike'
                ? 'bg-red-100 text-red-700 border border-red-200'
                : 'bg-gray-100 hover:bg-red-50 text-gray-700 hover:text-red-700'
            }"
                    >
                        <i class="fas fa-thumbs-down"></i>
                        <span>${dislikes.length}</span>
                    </button>
                    
                    <button 
                        onclick="toggleComments('${option.id}')"
                        class="flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                    >
                        <i class="fas fa-comment"></i>
                        <span>${option.comments.length}</span>
                    </button>
                </div>
                
                <!-- Voters list -->
                ${renderVotersList(likes, dislikes)}
                
                <!-- Comments section -->
                <div id="comments-${option.id}" class="hidden border-t pt-4">
                    <div class="mb-4">
                        <form onsubmit="handleAddComment(event, '${option.id}')" class="flex space-x-2">
                            <input 
                                type="text" 
                                name="comment"
                                placeholder="Ajouter un commentaire..."
                                required
                                class="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                            >
                            <button 
                                type="submit"
                                class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                            >
                                <i class="fas fa-paper-plane"></i>
                            </button>
                        </form>
                    </div>
                    
                    <div class="space-y-3 max-h-60 overflow-y-auto">
                        ${option.comments.map(comment => `
                            <div class="flex space-x-3">
                                <div class="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                                    <img src="${comment.creator.image}" class="fas fa-user text-gray-500 text-xs"></img>
                                </div>
                                <div class="flex-1">
                                    <div class="bg-gray-50 rounded-lg p-3">
                                        <div class="text-xs font-medium text-gray-600 mb-1">
                                            ${comment.creator.name}
                                        </div>
                                        <div class="text-sm text-gray-800">${comment.message}</div>
                                    </div>
                                    <div class="text-xs text-gray-500 mt-1">${formatDate(comment.createdAt)}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        showNotification('New option vote', option.label, '/topic/'+option.topicId, '/graphity.jpg')
    });

    // Check if user is logged in
    const userData = localStorage.getItem('currentUser');
    if (!userData) {
        window.location.href = '/';
        return;
    }

    currentUser = JSON.parse(userData);
    document.getElementById('currentUser').textContent = currentUser.name;

    // Get topic ID from URL
    const topicId = window.location.pathname.split('/')[2];
    if (!topicId) {
        window.location.href = '/home';
        return;
    }

    loadTopic(topicId);
    setupEventListeners();
});

function showNotification(title, message, url) {
    if (Notification.permission === "granted") {
        const notification = new Notification(title, {
            body: message,
            icon: "/icon.png" // facultatif, mets une icône
        });

        // Clic = ouvrir un lien
        notification.onclick = () => {
            window.open(url, "_blank");
        };
    }
}


function setupEventListeners() {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('currentUser');
        window.location.href = '/';
    });

    // Create option modal
    const createOptionBtn = document.getElementById('createOptionBtn');
    const createOptionModal = document.getElementById('createOptionModal');
    const closeOptionModal = document.getElementById('closeOptionModal');
    const cancelCreateOption = document.getElementById('cancelCreateOption');

    createOptionBtn.addEventListener('click', () => {
        createOptionModal.classList.remove('hidden');
    });

    closeOptionModal.addEventListener('click', () => {
        createOptionModal.classList.add('hidden');
    });

    cancelCreateOption.addEventListener('click', () => {
        createOptionModal.classList.add('hidden');
    });

    // Vote modal
    const voteModal = document.getElementById('voteModal');
    const cancelVote = document.getElementById('cancelVote');
    const confirmVote = document.getElementById('confirmVote');

    cancelVote.addEventListener('click', () => {
        voteModal.classList.add('hidden');
        currentVoteData = null;
    });

    confirmVote.addEventListener('click', handleConfirmVote);

    // Forms
    document.getElementById('createOptionForm').addEventListener('submit', handleCreateOption);
}

async function loadTopic(topicId) {
    const loading = document.getElementById('loading');
    const topicContent = document.getElementById('topicContent');

    try {
        const response = await fetch(`${API_BASE}/topics/${topicId}`);

        if (!response.ok) {
            throw new Error('Topic not found');
        }

        const topic = await response.json();
        currentTopic = topic;

        renderTopic(topic);

        loading.classList.add('hidden');
        topicContent.classList.remove('hidden');

    } catch (error) {
        console.error('Error loading topic:', error);
        loading.classList.add('hidden');

        const container = document.querySelector('.container');
        container.innerHTML = `
            <div class="text-center py-12">
                <div class="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-exclamation-triangle text-red-600 text-3xl"></i>
                </div>
                <h3 class="text-xl font-semibold text-gray-600 mb-2">Discussion not found</h3>
                <p class="text-gray-500 mb-6">Discussion do not exist or deleted</p>
                <a href="/home" class="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg transition-colors">
                    back Home
                </a>
            </div>
        `;
    }
}

function renderTopic(topic) {
    // Header
    document.getElementById('topicTitle').textContent = topic.title;
    document.getElementById('topicDescription').textContent = topic.description;
    document.getElementById('topicContext').textContent = topic.context || '';
    document.getElementById('topicCreator').textContent = topic.creator.name;
    document.getElementById('topicDate').textContent = formatDate(topic.createdAt);

    // Vote options
    renderVoteOptions(topic.voteOptions);
}

function renderVoteOptions(voteOptions) {
    const container = document.getElementById('voteOptions');

    if (voteOptions.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 bg-white rounded-xl shadow-sm border">
                <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-vote-yea text-gray-400 text-2xl"></i>
                </div>
                <h3 class="text-lg font-semibold text-gray-600 mb-2">No vote option</h3>
                <p class="text-gray-500 mb-4">Create first an Option to get started</p>
            </div>
        `;
        return;
    }

    container.innerHTML = voteOptions.map(option => {
        const likes = option.votes.filter(v => v.type === 'like');
        const dislikes = option.votes.filter(v => v.type === 'dislike');
        const userVote = option.votes.find(v => v.userId === currentUser.id);

        return `
            <div class="bg-white rounded-xl shadow-sm border p-6">
                <div class="flex justify-between items-start mb-4">
                    <h4 class="text-lg font-semibold text-gray-900">${option.label}</h4>
                    <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                        Par ${option.creator.name}
                    </span>
                </div>
                
                <!-- Vote buttons and counts -->
                <div class="flex items-center space-x-4 mb-6">
                    <button 
                        onclick="showVoteConfirmation('${option.id}', 'like')"
                        class="flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${userVote?.type === 'like'
                ? 'bg-green-100 text-green-700 border border-green-200'
                : 'bg-gray-100 hover:bg-green-50 text-gray-700 hover:text-green-700'
            }"
                    >
                        <i class="fas fa-thumbs-up"></i>
                        <span>${likes.length}</span>
                    </button>
                    
                    <button 
                        onclick="showVoteConfirmation('${option.id}', 'dislike')"
                        class="flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${userVote?.type === 'dislike'
                ? 'bg-red-100 text-red-700 border border-red-200'
                : 'bg-gray-100 hover:bg-red-50 text-gray-700 hover:text-red-700'
            }"
                    >
                        <i class="fas fa-thumbs-down"></i>
                        <span>${dislikes.length}</span>
                    </button>
                    
                    <button 
                        onclick="toggleComments('${option.id}')"
                        class="flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                    >
                        <i class="fas fa-comment"></i>
                        <span>${option.comments.length}</span>
                    </button>
                </div>
                
                <!-- Voters list -->
                ${renderVotersList(likes, dislikes)}
                
                <!-- Comments section -->
                <div id="comments-${option.id}" class="hidden border-t pt-4">
                    <div class="mb-4">
                        <form onsubmit="handleAddComment(event, '${option.id}')" class="flex space-x-2">
                            <input 
                                type="text" 
                                name="comment"
                                placeholder="Ajouter un commentaire..."
                                required
                                class="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                            >
                            <button 
                                type="submit"
                                class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                            >
                                <i class="fas fa-paper-plane"></i>
                            </button>
                        </form>
                    </div>
                    
                    <div class="space-y-3 max-h-60 overflow-y-auto">
                        ${option.comments.map(comment => `
                            <div class="flex space-x-3">
                                <div class="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                                    <img src="${comment.creator.image}" class="fas fa-user text-gray-500 text-xs"></img>
                                </div>
                                <div class="flex-1">
                                    <div class="bg-gray-50 rounded-lg p-3">
                                        <div class="text-xs font-medium text-gray-600 mb-1">
                                            ${comment.creator.name}
                                        </div>
                                        <div class="text-sm text-gray-800">${comment.message}</div>
                                    </div>
                                    <div class="text-xs text-gray-500 mt-1">${formatDate(comment.createdAt)}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderVotersList(likes, dislikes) {
    if (likes.length === 0 && dislikes.length === 0) {
        return '<p class="text-sm text-gray-500 mb-4">No vote for now</p>';
    }

    return `
        <div class="text-sm text-gray-600 mb-4">
            ${likes.length > 0 ? `
                <div class="mb-2">
                    <span class="text-green-600 font-medium">👍 Up :</span>
                    ${likes.map(vote => vote.user.name).join(', ')}
                </div>
            ` : ''}
            ${dislikes.length > 0 ? `
                <div>
                    <span class="text-red-600 font-medium">👎 Down :</span>
                    ${dislikes.map(vote => vote.user.name).join(', ')}
                </div>
            ` : ''}
        </div>
    `;
}

// Global functions
window.showVoteConfirmation = function (optionId, type) {
    const option = currentTopic.voteOptions.find(o => o.id === optionId);
    const voteMessage = document.getElementById('voteMessage');
    const confirmBtn = document.getElementById('confirmVote');

    voteMessage.textContent = `Voulez-vous ${type === 'like' ? 'voter pour' : 'voter contre'} "${option.label}" ?`;

    if (type === 'like') {
        confirmBtn.className = 'flex-1 py-3 px-4 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors';
    } else {
        confirmBtn.className = 'flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors';
    }

    document.getElementById('voteModal').classList.remove('hidden');
};

window.toggleComments = function (optionId) {
    const commentsDiv = document.getElementById(`comments-${optionId}`);
    commentsDiv.classList.toggle('hidden');
};

window.handleAddComment = async function (event, optionId) {
    event.preventDefault();

    const formData = new FormData(event.target);
    const message = formData.get('comment').trim();

    if (!message) return;

    try {
        const response = await fetch(`${API_BASE}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                voteId: optionId,
                message,
                createdBy: currentUser.id
            })
        });

        if (!response.ok) {
            throw new Error('Erreur lors de l\'ajout du commentaire');
        }

        // Refresh topic data
        loadTopic(currentTopic.id);

        // Reset form
        event.target.reset();

    } catch (error) {
        console.error('Error adding comment:', error);
        alert('Erreur lors de l\'ajout du commentaire');
    }
};

async function handleConfirmVote() {
    if (!currentVoteData) return;

    try {
        const response = await fetch(`${API_BASE}/votes`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                voteOptionId: currentVoteData.optionId,
                userId: currentUser.id,
                type: currentVoteData.type
            })
        });

        if (!response.ok) {
            throw new Error('Erreur lors du vote');
        }

        // Close modal
        document.getElementById('voteModal').classList.add('hidden');
        currentVoteData = null;

        // Refresh topic data
        loadTopic(currentTopic.id);

    } catch (error) {
        console.error('Error voting:', error);
        alert('Erreur lors du vote');
    }
}

async function handleCreateOption(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const label = formData.get('label').trim();

    if (!label) {
        alert('Veuillez entrer un libellé pour l\'option');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/vote-options`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                label,
                topicId: currentTopic.id,
                createdBy: currentUser.id
            })
        });

        if (!response.ok) {
            throw new Error('Erreur lors de la création');
        }

        // Close modal and reset form
        document.getElementById('createOptionModal').classList.add('hidden');
        e.target.reset();

        // Refresh topic data
        loadTopic(currentTopic.id);

    } catch (error) {
        console.error('Error creating option:', error);
        alert('Erreur lors de la création de l\'option');
    }
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));

    if (diffInHours < 1) return 'Il y a quelques minutes';
    if (diffInHours < 24) return `Il y a ${diffInHours}h`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `Il y a ${diffInDays}j`;

    return date.toLocaleDateString('fr-FR');
}