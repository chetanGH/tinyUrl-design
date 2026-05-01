import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    my_load_test: {
      executor: 'constant-arrival-rate',
      duration: '5m',               // Run for 1 minute
      rate: 334,                    // Start 100 iterations per second
      timeUnit: '1s',
      preAllocatedVUs: 100,          // Maintain 50 workers
      maxVUs: 500,                  // Allow scaling up to 100 workers
    },
  },
};

// const BASE_URL = 'http://app-user-service:3000';
const BASE_URL = 'http://app-user:3000';

export default function () {
  const id = Math.random().toString(36).substring(2);
  const email = `user_${id}@test.com`;
  const username = `user_${id}`;
  const payload_signup = JSON.stringify({ username: username, email: email, password: 'Bunny$01' });
  const params = { headers: { 'Content-Type': 'application/json' } };

  // 1. Register
  const reg = http.post(`${BASE_URL}/api/register`, payload_signup, params);
  // console.log(`Register response: ${reg.status} - ${reg.body}`);

  check(reg, { 'signup ok': (r) => r.status === 200 });

  // sleep(0.1);

  // 2. Login
  const payload_login = JSON.stringify({ email: email, password: 'Bunny$01' });
  const login = http.post(`${BASE_URL}/api/login`, payload_login, params);
  console.log(`Login response: ${login.status}`);
  // check(login, { 'login ok': (r) => r.status === 200 });
  check(login, {
    'read-after-write consistent': (r) => r.status === 200,
    'data matches': (r) => r.json().email === email,
  });
  console.log(`Login response body: ${JSON.parse(login.body).email} ==== ${email}`);
  if ([404,500,400].includes(login.status)) {
    console.warn(`CONSISTENCY ALERT: User ${email} not found on replica yet!`);
  }
  sleep(0.1);
}
// ls-HonAleVu-MOya-6252-NihU-XOsA6932de48
// docker exec -it pg-replica psql -U myuser -d mydatabase -c "SELECT count(*) FROM tinyUrl_u.Users;"