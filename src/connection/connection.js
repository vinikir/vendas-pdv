import axios from 'axios'

const api = axios.create({

    baseURL:"https://vendasbackcentral-388770734965.us-central1.run.app/",
    //baseURL:"http://192.168.0.59:3300/",

    timeout: 30000,
    headers: {
        'Content-Type':'application/json; charset=utf-8',
    }

})

api.interceptors.request.use((config) => {
    try {
        // Não sobrescreve um Authorization já definido explicitamente na chamada
        // (ex: ação autenticada por um funcionário diferente do operador do terminal).
        if (!config.headers.Authorization) {
            const usuarioSalvo = localStorage.getItem('usuario');
            const token = usuarioSalvo ? JSON.parse(usuarioSalvo)?.token : null;
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }
    } catch (e) {
        // localStorage inacessível ou JSON inválido: segue sem token
    }
    return config;
});

// Sessão expirada (token vencido ou ausente): limpa e volta pro login.
// Só reage às mensagens do middleware de token, para não deslogar em 401 de
// senha errada (ex.: autorização de admin).
const ehErroDeSessao = (error) => {
    const msg = String(error?.response?.data?.valor || '');
    return error?.response?.status === 401 && /token de autentica|sess[aã]o expirada/i.test(msg);
};

api.interceptors.response.use(
    (resposta) => resposta,
    (error) => {
        if (ehErroDeSessao(error)) {
            try {
                localStorage.removeItem('usuario');
            } catch (e) {
                // localStorage inacessível: só redireciona
            }
            if (!/\/login\/?$/.test(window.location.pathname)) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api