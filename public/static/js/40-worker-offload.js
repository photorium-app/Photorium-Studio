/**
 * Photorium Worker Compute Pool Manager (Phase B)
 * Coordinates concurrency-scaled Web Workers with zero-copy Transferable ArrayBuffers,
 * task queuing, and graceful fallbacks for main-thread responsiveness.
 */

(function () {
  'use strict';

  class WorkerPool {
    constructor(workerUrl = '/static/js/worker-compute.js', poolSize) {
      this.workerUrl = workerUrl;
      const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
      this.poolSize = poolSize || Math.max(2, Math.min(6, hw - 1));
      this.workers = [];
      this.freeWorkers = [];
      this.queue = [];
      this.taskIdCounter = 0;
      this.pendingTasks = new Map();
      this.enabled = typeof Worker !== 'undefined';

      if (this.enabled) {
        this._initPool();
      }
    }

    _initPool() {
      for (let i = 0; i < this.poolSize; i++) {
        try {
          const w = new Worker(this.workerUrl);
          w.onmessage = (e) => this._onMessage(w, e);
          w.onerror = (e) => this._onError(w, e);
          this.workers.push(w);
          this.freeWorkers.push(w);
        } catch (err) {
          console.warn('[WorkerPool] Could not instantiate Web Worker:', err);
          this.enabled = false;
          break;
        }
      }
    }

    _onMessage(worker, e) {
      const { id, ok, result, error } = e.data;
      const task = this.pendingTasks.get(id);
      if (task) {
        this.pendingTasks.delete(id);
        if (task.timeoutTimer) clearTimeout(task.timeoutTimer);
        if (ok) task.resolve(result);
        else task.reject(new Error(error || 'Worker task failed.'));
      }
      this.freeWorkers.push(worker);
      this._drainQueue();
    }

    _onError(worker, e) {
      console.error('[WorkerPool] Worker error:', e);
      this.freeWorkers.push(worker);
      this._drainQueue();
    }

    _drainQueue() {
      while (this.queue.length > 0 && this.freeWorkers.length > 0) {
        const item = this.queue.shift();
        const worker = this.freeWorkers.pop();
        const id = ++this.taskIdCounter;

        const timeoutMs = item.timeoutMs || 25000;
        const timeoutTimer = setTimeout(() => {
          if (this.pendingTasks.has(id)) {
            this.pendingTasks.delete(id);
            item.reject(new Error(`Worker task timed out after ${timeoutMs}ms`));
            this.freeWorkers.push(worker);
            this._drainQueue();
          }
        }, timeoutMs);

        this.pendingTasks.set(id, {
          resolve: item.resolve,
          reject: item.reject,
          timeoutTimer,
        });

        worker.postMessage({ id, task: item.task, payload: item.payload }, item.transfer || []);
      }
    }

    run(task, payload, transfer = [], timeoutMs = 25000) {
      return new Promise((resolve, reject) => {
        if (!this.enabled || this.workers.length === 0) {
          // Fallback to local synchronous processing
          return reject(new Error('Web Workers disabled or unavailable'));
        }
        this.queue.push({ task, payload, transfer, timeoutMs, resolve, reject });
        this._drainQueue();
      });
    }

    terminate() {
      for (const w of this.workers) {
        w.terminate();
      }
      this.workers = [];
      this.freeWorkers = [];
      this.queue = [];
      this.pendingTasks.clear();
    }
  }

  const pool = new WorkerPool();
  window.sgWorkerPool = pool;
})();
