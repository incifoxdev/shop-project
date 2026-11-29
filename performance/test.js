import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 10 },  // sube a 10 usuarios
    { duration: '1m',  target: 50 },  // sube a 50 usuarios
    { duration: '30s', target: 0 },   // baja a 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% de requests bajo 2 segundos
    http_req_failed: ['rate<0.01'],    // menos del 1% de errores
  },
};

const BASE_URL = 'https://api.incifox.org';

// Login para obtener token
function getToken() {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({
    email: 'admin@email.com',
    password: '123456'
  }), { headers: { 'Content-Type': 'application/json' } });

  return res.json('token');
}

export default function () {
  const token = getToken();

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  // Test 1 — Listar productos (público)
  const products = http.get(`${BASE_URL}/products`);
  check(products, {
    'GET /products status 200': r => r.status === 200,
    'GET /products < 500ms': r => r.timings.duration < 500
  });

  sleep(1);

  // Test 2 — Ver carrito (autenticado)
  const cart = http.get(`${BASE_URL}/cart/me`, { headers });
  check(cart, {
    'GET /cart/me status 200': r => r.status === 200,
    'GET /cart/me < 500ms': r => r.timings.duration < 500
  });

  sleep(1);

  // Test 3 — Dashboard stats (admin)
  const stats = http.get(`${BASE_URL}/dashboard/stats`, { headers });
  check(stats, {
    'GET /dashboard/stats status 200': r => r.status === 200,
    'GET /dashboard/stats < 1000ms': r => r.timings.duration < 1000
  });

  sleep(1);
}
