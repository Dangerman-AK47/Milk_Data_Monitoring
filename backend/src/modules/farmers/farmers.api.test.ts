import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { AppConfig } from '../../config/env.js';

function createMemoryApp() {
  const config: AppConfig = {
    nodeEnv: 'test',
    isProduction: false,
    port: 5000,
    host: '127.0.0.1',
    logLevel: 'error',
    trustProxy: false,
    serveFrontend: false,
    useInMemoryDb: true,
    dbClient: 'memory',
    corsOrigins: ['http://localhost:5173'],
    mongo: {
      dbName: 'milk_monitoring_test',
    },
    db: {
      host: 'localhost',
      port: 5432,
      database: 'milk_monitoring_test',
      user: 'postgres',
      password: '',
      ssl: false,
      max: 5,
      idleTimeoutMillis: 1000,
      connectionTimeoutMillis: 1000,
    },
    rateLimit: {
      windowMs: 60000,
      ingestMax: 1000,
      readMax: 1000,
    },
  };

  return createApp({ config }).app;
}

describe('Farmer Master API (/api/v1/farmers)', () => {
  let app: ReturnType<typeof createMemoryApp>;

  beforeEach(() => {
    app = createMemoryApp();
  });

  it('creates, updates, toggles, and deletes farmer records', async () => {
    const createRes = await request(app).post('/api/v1/farmers').send({
      stationId: 'STATION_001',
      farmerCode: '1100',
      farmerName: 'Ramesh Patel',
      mobileNumber: '9876543210',
      enable: 'Yes',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toMatchObject({
      id: 1,
      stationId: 'STATION_001',
      farmerCode: '1100',
      farmerName: 'Ramesh Patel',
      mobileNumber: '9876543210',
      enable: 'Yes',
    });

    const dupRes = await request(app).post('/api/v1/farmers').send({
      stationId: 'STATION_001',
      farmerCode: '1100',
      farmerName: 'Duplicate Farmer',
      mobileNumber: '9999999999',
      enable: 'Yes',
    });
    expect(dupRes.status).toBe(409);

    const updateRes = await request(app).put('/api/v1/farmers/1').send({
      stationId: 'STATION_001',
      farmerCode: '1100',
      farmerName: 'Ramesh K. Patel',
      mobileNumber: '9876500000',
      enable: 'No',
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.enable).toBe('No');
    expect(updateRes.body.data.farmerName).toBe('Ramesh K. Patel');

    const delRes = await request(app).delete('/api/v1/farmers/1');
    expect(delRes.status).toBe(200);

    const listRes = await request(app).get('/api/v1/farmers');
    expect(listRes.body.data).toHaveLength(0);
  });

  it('validates invalid farmer payloads', async () => {
    const res = await request(app).post('/api/v1/farmers').send({
      stationId: '',
      farmerCode: '',
      farmerName: '',
      mobileNumber: 'abc',
      enable: 'Maybe',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('imports bulk farmers, filters by stationId, searches by name or code, and exports CSV', async () => {
    const importRes = await request(app)
      .post('/api/v1/farmers/import')
      .send({
        farmers: [
          {
            stationId: 'STATION_001',
            farmerCode: '101',
            farmerName: 'Suresh Kumar',
            mobileNumber: '9876543211',
            enable: 'Yes',
          },
          {
            stationId: 'STATION_001',
            farmerCode: '102',
            farmerName: 'Mahesh Yadav',
            mobileNumber: '9876543212',
            enable: 'No',
          },
          {
            stationId: 'STATION_NORTH_01',
            farmerCode: 'F205',
            farmerName: 'Anita Devi',
            mobileNumber: '9876543213',
            enable: 'Yes',
          },
        ],
      });

    expect(importRes.status).toBe(200);
    expect(importRes.body.data).toEqual({
      importedCount: 3,
      createdCount: 3,
      updatedCount: 0,
    });

    const byStation = await request(app).get('/api/v1/farmers?stationId=STATION_NORTH_01');
    expect(byStation.status).toBe(200);
    expect(byStation.body.data).toHaveLength(1);
    expect(byStation.body.data[0].farmerName).toBe('Anita Devi');

    const byName = await request(app).get('/api/v1/farmers?search=mahesh');
    expect(byName.status).toBe(200);
    expect(byName.body.data).toHaveLength(1);
    expect(byName.body.data[0].farmerCode).toBe('102');

    const byCode = await request(app).get('/api/v1/farmers?search=F205');
    expect(byCode.status).toBe(200);
    expect(byCode.body.data).toHaveLength(1);
    expect(byCode.body.data[0].farmerName).toBe('Anita Devi');

    const exportRes = await request(app).get('/api/v1/farmers/export?stationId=STATION_001');
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.text).toContain('Station ID,Farmer Code,Farmer Name,Mobile Number,Enable');
    expect(exportRes.text).toContain('STATION_001,101,Suresh Kumar,9876543211,Yes');
    expect(exportRes.text).toContain('STATION_001,102,Mahesh Yadav,9876543212,No');
    expect(exportRes.text).not.toContain('Anita Devi');
  });

  it('supports direct CSV and JSON file uploads via multipart/form-data and raw text/csv on POST /api/v1/farmers/import', async () => {
    const csvBuffer = Buffer.from(
      [
        'Station ID,Farmer Code,Farmer Name,Mobile Number,Enable',
        'STATION_005,501,Karan Joshi,9876500001,Yes',
        'STATION_005,502,Meena Kumari,9876500002,No',
      ].join('\n'),
      'utf8'
    );

    const multipartCsvRes = await request(app)
      .post('/api/v1/farmers/import')
      .attach('file', csvBuffer, 'farmers.csv');

    expect(multipartCsvRes.status).toBe(200);
    expect(multipartCsvRes.body.data).toEqual({
      importedCount: 2,
      createdCount: 2,
      updatedCount: 0,
    });

    const jsonBuffer = Buffer.from(
      JSON.stringify([
        {
          stationId: 'STATION_005',
          farmerCode: '501',
          farmerName: 'Karan Joshi Updated',
          mobileNumber: '9876500009',
          enable: 'No',
        },
      ]),
      'utf8'
    );

    const multipartJsonRes = await request(app)
      .post('/api/v1/farmers/import')
      .attach('file', jsonBuffer, 'farmers.json');

    expect(multipartJsonRes.status).toBe(200);
    expect(multipartJsonRes.body.data).toEqual({
      importedCount: 1,
      createdCount: 0,
      updatedCount: 1,
    });

    const rawCsvRes = await request(app)
      .post('/api/v1/farmers/import')
      .set('Content-Type', 'text/csv')
      .send('Station ID,Farmer Code,Farmer Name,Mobile Number,Enable\nSTATION_005,503,Vikram Singh,9876500003,Yes');

    expect(rawCsvRes.status).toBe(200);
    expect(rawCsvRes.body.data.createdCount).toBe(1);

    const listRes = await request(app).get('/api/v1/farmers?stationId=STATION_005');
    expect(listRes.body.data).toHaveLength(3);
  });
});
