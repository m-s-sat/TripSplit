import type { Request, Response } from 'express';
import type { DemoService } from '../services/demo.service';
import { Controller } from './base.controller';

export class DemoController extends Controller {
  constructor(private readonly demo: DemoService) {
    super();
  }

  start = async (_req: Request, res: Response): Promise<void> => {
    this.send(res, await this.demo.start(), 201);
  };
}
