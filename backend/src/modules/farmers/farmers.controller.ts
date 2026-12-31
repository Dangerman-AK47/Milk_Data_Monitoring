import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../../middleware/errorHandler.js';
import { DuplicateFarmerError } from './farmers.memory.repository.js';
import { parseUploadedFarmerFile } from './farmers.importParser.js';
import type { FarmersService } from './farmers.service.js';
import {
  validateFarmerPayload,
  validateFarmersImportPayload,
  validateFarmersQuery,
} from './farmers.validation.js';

function isDuplicateError(err: unknown): boolean {
  if (err instanceof DuplicateFarmerError) return true;
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return code === '23505' || code === 11000;
  }
  return false;
}

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export class FarmersController {
  constructor(private readonly farmersService: FarmersService) {}

  listFarmers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateFarmersQuery(req.query as Record<string, unknown>);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Invalid query parameters',
          errors: validation.errors,
        });
        return;
      }

      const result = await this.farmersService.listFarmers(validation.data);
      res.status(200).json({
        success: true,
        data: result.farmers,
        pagination: result.pagination,
        stations: result.stations,
      });
    } catch (err) {
      next(err);
    }
  };

  createFarmer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateFarmerPayload(req.body);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Validation failed for farmer record',
          errors: validation.errors,
        });
        return;
      }

      const created = await this.farmersService.createFarmer(validation.data);
      res.status(201).json({
        success: true,
        message: 'Farmer created successfully',
        data: created,
      });
    } catch (err) {
      if (isDuplicateError(err)) {
        res.status(409).json({
          success: false,
          message: 'A farmer with this Farmer Code already exists for the selected Station ID',
        });
        return;
      }
      next(err);
    }
  };

  updateFarmer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawId = req.params.id;
      if (!/^\d+$/.test(rawId)) {
        throw new HttpError(400, 'Invalid farmer ID');
      }
      const id = Number.parseInt(rawId, 10);

      const validation = validateFarmerPayload(req.body);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Validation failed for farmer record',
          errors: validation.errors,
        });
        return;
      }

      const updated = await this.farmersService.updateFarmer(id, validation.data);
      if (!updated) {
        throw new HttpError(404, 'Farmer not found');
      }

      res.status(200).json({
        success: true,
        message: 'Farmer updated successfully',
        data: updated,
      });
    } catch (err) {
      if (isDuplicateError(err)) {
        res.status(409).json({
          success: false,
          message: 'A farmer with this Farmer Code already exists for the selected Station ID',
        });
        return;
      }
      next(err);
    }
  };

  deleteFarmer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawId = req.params.id;
      if (!/^\d+$/.test(rawId)) {
        throw new HttpError(400, 'Invalid farmer ID');
      }
      const id = Number.parseInt(rawId, 10);

      const deleted = await this.farmersService.deleteFarmer(id);
      if (!deleted) {
        throw new HttpError(404, 'Farmer not found');
      }

      res.status(200).json({
        success: true,
        message: 'Farmer deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  importFarmers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      let rawPayload: unknown = req.body;
      const uploadedFiles = req.files as Express.Multer.File[] | undefined;

      if (Array.isArray(uploadedFiles) && uploadedFiles.length > 0) {
        const file = uploadedFiles[0];
        const parsedRows = parseUploadedFarmerFile(file.buffer, file.originalname, file.mimetype);
        rawPayload = { farmers: parsedRows };
      } else if (typeof req.body === 'string') {
        const parsedRows = parseUploadedFarmerFile(
          Buffer.from(req.body, 'utf8'),
          '',
          req.header('content-type') || ''
        );
        rawPayload = { farmers: parsedRows };
      }

      const validation = validateFarmersImportPayload(rawPayload);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Import validation failed',
          errors: validation.errors,
        });
        return;
      }

      const summary = await this.farmersService.importFarmers(validation.data);
      res.status(200).json({
        success: true,
        message: `Successfully imported ${summary.importedCount} farmer records`,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  };

  exportFarmersCsv = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateFarmersQuery(req.query as Record<string, unknown>);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Invalid export query parameters',
          errors: validation.errors,
        });
        return;
      }

      const farmers = await this.farmersService.exportFarmers(validation.data);
      const header = ['Station ID', 'Farmer Code', 'Farmer Name', 'Mobile Number', 'Enable'];
      const lines = [
        header.join(','),
        ...farmers.map((f) =>
          [
            escapeCsvCell(f.stationId),
            escapeCsvCell(f.farmerCode),
            escapeCsvCell(f.farmerName),
            escapeCsvCell(f.mobileNumber),
            escapeCsvCell(f.enable),
          ].join(',')
        ),
      ];

      const csvContent = `\uFEFF${lines.join('\r\n')}\r\n`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="farmers_export.csv"');
      res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  };
}
