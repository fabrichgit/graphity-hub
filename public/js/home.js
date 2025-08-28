const API_BASE = '/api';
if (Notification.permission === "default") {
    Notification.requestPermission();
}

const socket = io();


let currentUser = null;

document.addEventListener('DOMContentLoaded', function () {

    // socket topic
    socket.on("topic:created", (topic) => {
        console.log("Nouveau topic :", topic);
        const voteCount = topic.voteOptions.reduce((total, option) =>
            total + option.votes.length, 0
        );
        const commentCount = topic.voteOptions.reduce((total, option) =>
            total + option.comments.length, 0
        );

        const topicsList = document.getElementById('topicsList');

        topicsList.innerHTML = `
            <div class="bg-white rounded-xl shadow-sm border hover:shadow-md transition-shadow duration-200">
                <div class="p-6">
                    <div class="flex justify-between items-start mb-4">
                        <h3 class="text-xl font-bold text-gray-900 mb-2">${topic.title}</h3>
                        <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                            ${formatDate(topic.createdAt)}
                        </span>
                    </div>
                    
                    <p class="text-gray-700 mb-4 line-clamp-2">${topic.description}</p>
                    
                    <div class="flex items-center justify-between">
                        <div class="flex flex-wrap items-center text-sm text-gray-500 gap-10">
                            <div class="flex items-center gap-4">
                                <img src="${topic.creator.image}" class="w-14 h-auto rounded-full"/>
                                <p>${topic.creator.name}</p>
                            </div>
                            <div class="flex items-center">
                                <i class="fas fa-vote-yea mr-1"></i>
                                ${voteCount} vote
                            </div>
                            <div class="flex items-center">
                                <i class="fas fa-comment mr-1"></i>
                                ${commentCount} comments
                            </div>
                        </div>
                        
                        <a 
                            href="/topic/${topic.id}" 
                            class="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
                        >
                            enter
                        </a>
                    </div>
                </div>
            </div>
        `+ topicsList.innerHTML;

        if (Notification.permission === "granted") {
            const notification = new Notification("New Topic released 🚀", {
                body: topic.title,
                icon: "/vite.svg" // facultatif, mets une icône
            });

            // Clic = ouvrir un lien
            notification.onclick = () => {
                window.open(`/topic/${topic.id}`, "_blank");
            };
        }
    });

    // Check if user is logged in
    const userData = localStorage.getItem('currentUser');
    if (!userData) {
        window.location.href = '/';
        return;
    }

    currentUser = JSON.parse(userData);
    document.getElementById('currentUser').textContent = currentUser.name;

    loadTopics();
    setupEventListeners();
});

function setupEventListeners() {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('currentUser');
        window.location.href = '/';
    });

    // Create topic modal
    const createTopicBtn = document.getElementById('createTopicBtn');
    const createTopicModal = document.getElementById('createTopicModal');
    const closeModal = document.getElementById('closeModal');
    const cancelCreate = document.getElementById('cancelCreate');

    createTopicBtn.addEventListener('click', () => {
        createTopicModal.classList.remove('hidden');
    });

    closeModal.addEventListener('click', () => {
        createTopicModal.classList.add('hidden');
    });

    cancelCreate.addEventListener('click', () => {
        createTopicModal.classList.add('hidden');
    });

    // Create topic form
    document.getElementById('createTopicForm').addEventListener('submit', handleCreateTopic);
}

async function loadTopics() {
    const loading = document.getElementById('loading');
    const topicsList = document.getElementById('topicsList');
    const emptyState = document.getElementById('emptyState');

    try {
        const response = await fetch(`${API_BASE}/topics`);
        const topics = await response.json();

        loading.classList.add('hidden');

        if (topics.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            renderTopics(topics);
        }

    } catch (error) {
        console.error('Error loading topics:', error);
        loading.classList.add('hidden');
        topicsList.innerHTML = `
            <div class="text-center py-8">
                <div class="text-red-600 mb-2">
                    <i class="fas fa-exclamation-triangle text-2xl"></i>
                </div>
                <p class="text-red-600">Error while loading discussions</p>
            </div>
        `;
    }
}

function renderTopics(topics) {
    const topicsList = document.getElementById('topicsList');

    topicsList.innerHTML = topics.map(topic => {
        const voteCount = topic.voteOptions.reduce((total, option) =>
            total + option.votes.length, 0
        );
        const commentCount = topic.voteOptions.reduce((total, option) =>
            total + option.comments.length, 0
        );

        return `
            <div class="bg-white rounded-xl shadow-sm border hover:shadow-md transition-shadow duration-200">
                <div class="p-6">
                    <div class="flex justify-between items-start mb-4">
                        <h3 class="text-xl font-bold text-gray-900 mb-2">${topic.title}</h3>
                        <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                            ${formatDate(topic.createdAt)}
                        </span>
                    </div>
                    
                    <p class="text-gray-700 mb-4 line-clamp-2">${topic.description}</p>
                    
                    <div class="flex items-center justify-between">
                        <div class="flex flex-wrap items-center text-sm text-gray-500 gap-10">
                            <div class="flex items-center gap-4">
                                <img src="${topic.creator.image}" class="w-14 h-auto rounded-full"/>
                                <p>${topic.creator.name}</p>
                            </div>
                            <div class="flex items-center">
                                <i class="fas fa-vote-yea mr-1"></i>
                                ${voteCount} vote
                            </div>
                            <div class="flex items-center">
                                <i class="fas fa-comment mr-1"></i>
                                ${commentCount} comments
                            </div>
                        </div>
                        
                        <a 
                            href="/topic/${topic.id}" 
                            class="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
                        >
                            enter
                        </a>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function handleCreateTopic(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const title = formData.get('title').trim();
    const description = formData.get('description').trim();
    const context = formData.get('context').trim();

    if (!title || !description) {
        alert('Veuillez remplir tous les champs obligatoires');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/topics`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title,
                description,
                context,
                createdBy: currentUser.id
            })
        });

        if (!response.ok) {
            throw new Error('Erreur lors de la création');
        }

        const topic = await response.json();

        // Close modal and reset form
        document.getElementById('createTopicModal').classList.add('hidden');
        e.target.reset();

        // Redirect to the new topic
        window.location.href = `/topic/${topic.id}`;

    } catch (error) {
        console.error('Error creating topic:', error);
        alert('Erreur lors de la création du topic');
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