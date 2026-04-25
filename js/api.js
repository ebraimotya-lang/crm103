const API_BASE = 'http://localhost/delta/api';

const Http = {
  async req(method, url, body = null) {
    const opts = { method, credentials: 'include', headers: { 'Content-Type': 'application/json' } };
    if (body && method !== 'GET') opts.body = JSON.stringify(body);
    try {
      const res  = await fetch(API_BASE + url, opts);
      const data = await res.json();
      if (res.status === 401) { showLogin(); }
      return data;
    } catch (e) {
      toast('تعذّر الاتصال بالسيرفر', 'danger');
      return { success: false, message: 'خطأ في الاتصال' };
    }
  },
  get:    (url)       => Http.req('GET',    url),
  post:   (url, body) => Http.req('POST',   url, body),
  put:    (url, body) => Http.req('PUT',    url, body),
  delete: (url)       => Http.req('DELETE', url),
};

const API = {
  login:    (e, p)    => Http.post('/login',  { email: e, password: p }),
  logout:   ()        => Http.post('/logout'),
  me:       ()        => Http.get('/me'),
  dashboard:()        => Http.get('/dashboard'),
  customers:{
    list:   (p={})    => Http.get('/customers?'   + new URLSearchParams(p)),
    get:    (id)      => Http.get(`/customers/${id}`),
    create: (d)       => Http.post('/customers',  d),
    update: (id,d)    => Http.put(`/customers/${id}`, d),
    delete: (id)      => Http.delete(`/customers/${id}`),
  },
  deals:{
    list:   (p={})    => Http.get('/deals?' + new URLSearchParams(p)),
    create: (d)       => Http.post('/deals', d),
    update: (id,d)    => Http.put(`/deals/${id}`, d),
    delete: (id)      => Http.delete(`/deals/${id}`),
  },
  complaints:{
    list:   (p={})    => Http.get('/complaints?' + new URLSearchParams(p)),
    create: (d)       => Http.post('/complaints', d),
    update: (id,d)    => Http.put(`/complaints/${id}`, d),
    delete: (id)      => Http.delete(`/complaints/${id}`),
  },
  tasks:{
    list:   (p={})    => Http.get('/tasks?' + new URLSearchParams(p)),
    create: (d)       => Http.post('/tasks', d),
    update: (id,d)    => Http.put(`/tasks/${id}`, d),
    delete: (id)      => Http.delete(`/tasks/${id}`),
  },
  users:{
    list:   ()        => Http.get('/users'),
    create: (d)       => Http.post('/users', d),
    update: (id,d)    => Http.put(`/users/${id}`, d),
    delete: (id)      => Http.delete(`/users/${id}`),
  },
  notifs:{
    list:    (p={})   => Http.get('/notifications?' + new URLSearchParams(p)),
    read:    (id)     => Http.put(`/notifications/${id}/read`),
    readAll: ()       => Http.put('/notifications/read-all'),
  },
};