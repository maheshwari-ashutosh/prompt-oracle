import { execaCommand } from 'execa';

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ProcessOptions {
  input?: string;
  env?: Record<string, string>;
}

export interface IProcessExecutor {
  run(command: string, options?: ProcessOptions): Promise<ProcessResult>;
}

export class ProcessExecutor implements IProcessExecutor {
  async run(command: string, options: ProcessOptions = {}): Promise<ProcessResult> {
    const subprocess = execaCommand(command, {
      input: options.input,
      env: options.env,
      shell: true
    });

    const result = await subprocess;
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.exitCode ?? 0
    };
  }
}
