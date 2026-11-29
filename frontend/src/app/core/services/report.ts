import { Injectable } from '@angular/core';
import { SaleService } from './sale';
import { Sale } from '../models/sale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

@Injectable({
  providedIn: 'root'
})
export class ReportService {

  constructor(private saleService: SaleService) {}

  exportToPDF(sales: Sale[]): void {
    const doc = new jsPDF();

    // Título
    doc.setFontSize(18);
    doc.setTextColor(25, 118, 210);
    doc.text('Reporte de Ventas', 14, 20);

    // Fecha
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generado: ${new Date().toLocaleDateString('es-CL')}`, 14, 28);

    // Resumen
    const total = sales.reduce((sum, s) => sum + Number(s.total), 0);
    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text(`Total ventas: ${sales.length}`, 14, 38);
    doc.text(`Ingresos totales: ${this.formatCLP(total)}`, 14, 45);

    // Tabla
    autoTable(doc, {
      startY: 55,
      head: [['#', 'Fecha', 'Productos', 'Total']],
      body: sales.map(sale => [
        `#${String(sale.id).padStart(5, '0')}`,
        new Date(sale.createdAt).toLocaleDateString('es-CL'),
        sale.details?.length || 0,
        this.formatCLP(Number(sale.total))
      ]),
      headStyles: { fillColor: [25, 118, 210] },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      foot: [['', '', 'Total', this.formatCLP(total)]],
      footStyles: { fillColor: [25, 118, 210], fontStyle: 'bold' }
    });

    doc.save(`reporte-ventas-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  exportToExcel(sales: Sale[]): void {
    const data = sales.map(sale => ({
      'N° Venta': `#${String(sale.id).padStart(5, '0')}`,
      'Fecha': new Date(sale.createdAt).toLocaleDateString('es-CL'),
      'Hora': new Date(sale.createdAt).toLocaleTimeString('es-CL'),
      'Productos': sale.details?.length || 0,
      'Total (CLP)': Number(sale.total)
    }));

    // Agregar fila de total
    data.push({
      'N° Venta': '',
      'Fecha': '',
      'Hora': '',
      'Productos': 0,
      'Total (CLP)': sales.reduce((sum, s) => sum + Number(s.total), 0)
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ventas');

    // Ajustar ancho de columnas
    ws['!cols'] = [
      { wch: 12 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 }
    ];

    XLSX.writeFile(wb, `reporte-ventas-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  private formatCLP(amount: number): string {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0
    }).format(amount);
  }
}
