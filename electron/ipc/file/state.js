/**
 * Store de jobs de download de arquivos em andamento (AbortControllers).
 */

export function createFileJobStore() {
  const jobs = new Map();

  return {
    begin(id) {
      const controller = new AbortController();
      jobs.set(id, controller);
      return controller;
    },
    abort(id) {
      const controller = jobs.get(id);
      if (!controller) return false;
      controller.abort();
      return true;
    },
    end(id) {
      jobs.delete(id);
    },
    has(id) {
      return jobs.has(id);
    },
    get(id) {
      return jobs.get(id) || null;
    },
  };
}

export const fileJobStore = createFileJobStore();
