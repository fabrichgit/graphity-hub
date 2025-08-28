const API_BASE = '/api';

document.addEventListener('DOMContentLoaded', function() {
    // Check if user is already logged in
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
        window.location.href = '/home';
        return;
    }

    loadPredefinedUsers();
    setupLoginForm();
});

async function loadPredefinedUsers() {
    try {
        const response = await fetch(`${API_BASE}/predefined-users`);
        const users = await response.json();
        
        const container = document.getElementById('predefinedUsers');
        container.innerHTML = users.map(user => `
            <button 
                class="w-full p-4 text-left border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-all duration-200 group"
                onclick="loginWithPredefined('${user.name}', '${user.whatsapp}', '${user.image}')"
            >
                <div class="flex items-center">
                    <div class="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mr-3 group-hover:bg-blue-100">
                        <img src="${user.image}" class="fas fa-user text-gray-500 group-hover:text-blue-600"/>
                    </div>
                    <div>
                        <div class="font-medium text-gray-900">${user.name}</div>
                        <div class="text-sm text-gray-500">${user.whatsapp}</div>
                    </div>
                </div>
            </button>
        `).join('');
    } catch (error) {
        console.error('Error loading predefined users:', error);
    }
}

function setupLoginForm() {
    const form = document.getElementById('loginForm');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(form);
        const name = formData.get('name').trim();
        const whatsapp = formData.get('whatsapp').trim();
        
        if (!name || !whatsapp) {
            alert('Veuillez remplir tous les champs');
            return;
        }
        
        await loginUser(name, whatsapp);
    });
}

async function loginUser(name, whatsapp, image = '') {
    const loading = document.getElementById('loading');
    loading.classList.remove('hidden');
    
    try {
        const response = await fetch(`${API_BASE}/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, whatsapp, image })
        });
        
        if (!response.ok) {
            throw new Error('Erreur de connexion');
        }
        
        const user = await response.json();
        localStorage.setItem('currentUser', JSON.stringify(user));
        
        // Redirect to home page
        window.location.href = '/home';
        
    } catch (error) {
        console.error('Login error:', error);
        alert('Erreur lors de la connexion. Veuillez réessayer.');
    } finally {
        loading.classList.add('hidden');
    }
}

window.loginWithPredefined = loginWithPredefined;
async function loginWithPredefined(name, whatsapp, image) {
    await loginUser(name, whatsapp, image);
}