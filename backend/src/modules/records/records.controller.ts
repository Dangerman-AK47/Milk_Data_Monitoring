import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../../middleware/errorHandler.js';
import type { RecordsService } from './records.service.js';
import { validateRecordPayload, validateRecordsQuery } from './records.validation.js';
import { logger } from '../../utils/logger.js';

export class RecordsController {
  constructor(private readonly recordsService: RecordsService) {}

  createRecord = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateRecordPayload(req.body);
      if (!validation.valid) {
        logger.warn('Rejected invalid incoming record payload', {
          errorCount: validation.errors.length,
          fields: validation.errors.map((e) => e.field),
        });
        res.status(400).json({
          success: false,
          message: 'Validation failed for incoming record',
          errors: validation.errors,
        });
        return;
      }

      const savedRecord = await this.recordsService.createRecord(validation.data);

      res.status(201).json({
        success: true,
        message: 'Record saved successfully',
        data: savedRecord,
      });
    } catch (err) {
      next(err);
    }
  };

  listRecords = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateRecordsQuery(req.query as Record<string, unknown>);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Invalid query parameters',
          errors: validation.errors,
        });
        return;
      }

      const result = await this.recordsService.getRecords(validation.data);

      res.status(200).json({
        success: true,
        data: result.records,
        pagination: result.pagination,
        summary: result.summary,
      });
    } catch (err) {
      next(err);
    }
  };

  getRecordById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawId = req.params.id;
      if (!/^\d+$/.test(rawId)) {
        throw new HttpError(400, 'Invalid record ID. Must be a positive integer.');
      }

      const id = Number.parseInt(rawId, 10);
      if (!Number.isSafeInteger(id) || id < 1) {
        throw new HttpError(400, 'Invalid record ID. Must be a positive integer.');
      }

      const record = await this.recordsService.getRecordById(id);
      if (!record) {
        throw new HttpError(404, 'Record not found');
      }

      res.status(200).json({
        success: true,
        data: record,
      });
    } catch (err) {
      next(err);
    }
  };

  listStations = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stationDetails = await this.recordsService.getStations();
      res.status(200).json({
        success: true,
        data: {
          stations: stationDetails.map((s) => s.stationId),
          details: stationDetails,
        },
      });
    } catch (err) {
      next(err);
    }
  };
}
