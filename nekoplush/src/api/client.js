export async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const headers = { Accept: 'application/json' };
    if (method !== 'GET') {
      const response = await fetch('/api/auth/csrf', { credentials: 'same-origin', signal: controller.signal });
      if (!response.ok) throw new Error('Не удалось подготовить запрос. Обновите страницу.');
      const csrf = await response.json();
      if (!csrf.token || !csrf.headerName) throw new Error('Сервер вернул некорректный ответ.');
      headers[csrf.headerName] = csrf.token;
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/api${path}`, {
      method, headers, credentials: 'same-origin', signal: controller.signal,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    let data;
    try { data = await response.json(); }
    catch { throw new Error('Сервер вернул некорректный ответ. Попробуйте позже.'); }
    if (!response.ok) {
      if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-expired'));
      const error = new Error(data.error || 'Не удалось выполнить запрос.');
      error.fields = data.fields || {}; error.status = response.status;
      throw error;
    }
    return data;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error.name === 'AbortError') throw new Error('Сервер долго не отвечает. Попробуйте ещё раз.');
    if (error instanceof TypeError) throw new Error('Не удалось связаться с сервером. Проверьте подключение и запуск Spring.');
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
export const formatPrice = value => `${Number(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`;
export const formatDate = value => new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
