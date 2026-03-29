/**
 * Kai the Sage — Print Queue Tools
 *
 * Monitor Orca Slicer and FlashForge printers.
 * Checks local Orca Slicer output and FlashForge cloud/local API.
 *
 * TODO: Adapt paths and API endpoints to your specific printer setup.
 * FlashForge models with cloud support use the FlashCloud API.
 * Local network printers can be polled directly via their HTTP API.
 */
import { readdir, readFile, stat } from 'fs/promises';
import { join } from 'path';

const ORCA_SLICER_PATH = process.env.ORCA_SLICER_PATH ?? '';
const FLASHFORGE_API_URL = process.env.FLASHFORGE_API_URL ?? '';

interface PrintJob {
  id: string;
  name: string;
  status: 'printing' | 'completed' | 'failed' | 'cancelled' | 'queued';
  progress?: number;
  started?: string;
  completed?: string;
  duration?: string;
  material?: string;
  materialUsed?: string;
}

export const printQueueTools = {
  async status() {
    try {
      const jobs: PrintJob[] = [];

      // Check FlashForge API for active printer status
      if (FLASHFORGE_API_URL) {
        try {
          const res = await fetch(`${FLASHFORGE_API_URL}/printer/status`);
          if (res.ok) {
            const data = await res.json() as any;
            if (data.currentJob) {
              jobs.push({
                id: data.currentJob.id ?? 'active',
                name: data.currentJob.name ?? 'Unknown',
                status: 'printing',
                progress: data.currentJob.progress ?? 0,
                started: data.currentJob.startTime ?? '',
                material: data.currentJob.material ?? '',
              });
            }
          }
        } catch {
          // FlashForge API not available
        }
      }

      // Check Orca Slicer output directory for recent jobs
      if (ORCA_SLICER_PATH) {
        try {
          const files = await readdir(ORCA_SLICER_PATH);
          const gcodeFiles = files.filter((f) => f.endsWith('.gcode') || f.endsWith('.3mf'));

          for (const file of gcodeFiles.slice(-5)) {
            const filePath = join(ORCA_SLICER_PATH, file);
            const stats = await stat(filePath);
            jobs.push({
              id: file,
              name: file.replace(/\.(gcode|3mf)$/, ''),
              status: 'queued',
              started: stats.mtime.toISOString(),
            });
          }
        } catch {
          // Orca Slicer path not found
        }
      }

      if (jobs.length === 0) {
        return { content: [{ type: 'text' as const, text: 'No active print jobs found. Check that ORCA_SLICER_PATH and FLASHFORGE_API_URL are configured.' }] };
      }

      return { content: [{ type: 'text' as const, text: JSON.stringify(jobs, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Print queue status error: ${err.message}` }], isError: true };
    }
  },

  async history({ limit }: { limit: number }) {
    try {
      const jobs: PrintJob[] = [];

      if (FLASHFORGE_API_URL) {
        try {
          const res = await fetch(`${FLASHFORGE_API_URL}/printer/history?limit=${limit}`);
          if (res.ok) {
            const data = await res.json() as any;
            for (const job of (data.jobs ?? [])) {
              jobs.push({
                id: job.id,
                name: job.name,
                status: job.status,
                started: job.startTime,
                completed: job.endTime,
                duration: job.duration,
                materialUsed: job.materialUsed,
              });
            }
          }
        } catch {
          // FlashForge API not available
        }
      }

      if (jobs.length === 0) {
        return { content: [{ type: 'text' as const, text: 'No print history available. FlashForge API may not be configured.' }] };
      }

      return { content: [{ type: 'text' as const, text: JSON.stringify(jobs, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Print history error: ${err.message}` }], isError: true };
    }
  },

  async watch({ job_id }: { job_id: string }) {
    try {
      if (!FLASHFORGE_API_URL) {
        return { content: [{ type: 'text' as const, text: 'FlashForge API not configured. Set FLASHFORGE_API_URL to enable job watching.' }] };
      }

      const res = await fetch(`${FLASHFORGE_API_URL}/printer/job/${job_id}`);
      if (!res.ok) {
        return { content: [{ type: 'text' as const, text: `Job ${job_id} not found.` }], isError: true };
      }

      const data = await res.json() as any;
      const status = {
        id: job_id,
        name: data.name,
        status: data.status,
        progress: data.progress,
        estimatedTimeRemaining: data.estimatedTimeRemaining,
        temperature: data.temperature,
      };

      return { content: [{ type: 'text' as const, text: JSON.stringify(status, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Print watch error: ${err.message}` }], isError: true };
    }
  },
};
