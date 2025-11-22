import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException } from '@nestjs/common';
import { AgendaService } from '../agenda.service';
import { Agenda } from '../agenda.schema';
import * as XLSX from 'xlsx';

describe('AgendaService', () => {
  let service: AgendaService;
  let mockAgendaModel: any;

  const mockExcel = (data: any[]) => {
    jest.spyOn(XLSX, 'read').mockReturnValue({
      Sheets: { Sheet1: {} },
      SheetNames: ['Sheet1'],
    } as any);
    jest.spyOn(XLSX.utils, 'sheet_to_json').mockReturnValue(data);
  };

  const mockFile = {
    buffer: Buffer.from('data'),
    originalname: 'agenda.xlsx',
  } as Express.Multer.File;

  beforeEach(async () => {
    mockAgendaModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue([]),
      }),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      insertMany: jest.fn().mockResolvedValue([{ _id: '1' }]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgendaService,
        { provide: getModelToken(Agenda.name), useValue: mockAgendaModel },
      ],
    }).compile();

    service = module.get<AgendaService>(AgendaService);
    jest.clearAllMocks();
  });

  describe('importarAgenda', () => {
    it('debe rechazar archivo null o vacío', async () => {
      await expect(service.importarAgenda(null as any)).rejects.toThrow(
        BadRequestException,
      );

      mockExcel([]);
      await expect(service.importarAgenda(mockFile)).rejects.toThrow(
        'El archivo está vacío',
      );
    });

    it('debe importar y mapear datos correctamente', async () => {
      const data = [
        {
          'Curso ID': 'DS2-2025',
          'Docente ID': '1010',
          'Nombre Curso': 'Dev Software',
          'Nombre Docente': 'Juan',
          'Día Semana': 'Lunes',
          'Hora Inicio': '08:00',
          'Hora Fin': '10:00',
          Salón: 'A301',
        },
      ];
      mockExcel(data);

      const result = await service.importarAgenda(mockFile);

      expect(mockAgendaModel.deleteMany).toHaveBeenCalledWith({});
      expect(mockAgendaModel.insertMany).toHaveBeenCalled();
      expect(result.total).toBe(1);

      const inserted = mockAgendaModel.insertMany.mock.calls[0][0][0];
      expect(inserted.cursoId).toBe('DS2-2025');
      expect(inserted.docenteId).toBe('1010');
    });

    it('debe convertir campos null/undefined a string vacío', async () => {
      mockExcel([
        {
          'Curso ID': 'TEST',
          'Docente ID': null,
          'Nombre Curso': undefined,
        },
      ]);

      await service.importarAgenda(mockFile);

      const inserted = mockAgendaModel.insertMany.mock.calls[0][0][0];
      expect(inserted.docenteId).toBe('');
      expect(inserted.nombreCurso).toBe('');
    });
  });

  describe('obtenerAgenda', () => {
    it('debe retornar todos los registros', async () => {
      const mockData = [{ _id: '1', cursoId: 'DS2' }];
      mockAgendaModel.find.mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockData),
      });

      const result = await service.obtenerAgenda();

      expect(result).toEqual(mockData);
    });
  });
});
