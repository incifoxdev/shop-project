import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import Chart from 'chart.js/auto';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import { Auth } from '../../core/services/auth';
import { ProductService } from '../../core/services/product';
import { SaleService } from '../../core/services/sale';
import { DashboardService } from '../../core/services/dashboard';
import { ReportService } from '../../core/services/report';

import { Product } from '../../core/models/product';
import { Sale } from '../../core/models/sale';
import { DashboardStats } from '../../core/models/dashboard-stats';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    MatCardModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('salesChart') salesChartCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('topProductsChart') topProductsChartCanvas?: ElementRef<HTMLCanvasElement>;

  stats?: DashboardStats;
  totalProducts = 0;
  totalSales = 0;
  salesToday = 0;
  salesThisMonth = 0;
  lowStockProducts = 0;
  lowStockProductList: Product[] = [];
  recentSales: Sale[] = [];
  allSales: Sale[] = [];
  loading = true;
  errorMessage = '';

  private salesChart?: Chart<'bar', number[], string>;
  private topProductsChart?: Chart<'bar', number[], string>;
  private viewInitialized = false;

  constructor(
    private auth: Auth,
    private productService: ProductService,
    private saleService: SaleService,
    private dashboardService: DashboardService,
    private reportService: ReportService,
    private cdr: ChangeDetectorRef
  ) {}

  get email(): string {
    return this.auth.getEmail() ?? 'Usuario';
  }

  ngOnInit(): void {
    const userId = this.auth.getUserId();
    if (!userId) {
      this.loading = false;
      this.errorMessage = 'No se encontró el usuario autenticado.';
      this.cdr.markForCheck();
      return;
    }
    this.loadDashboard(userId);
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.createCharts();
  }

  ngOnDestroy(): void {
    this.salesChart?.destroy();
    this.topProductsChart?.destroy();
  }

  exportPDF(): void {
    this.reportService.exportToPDF(this.allSales);
  }

  exportExcel(): void {
    this.reportService.exportToExcel(this.allSales);
  }

  private loadDashboard(userId: string): void {
    this.loading = true;
    this.errorMessage = '';

    forkJoin({
      products: this.productService.getProducts(),
      sales: this.saleService.getAllSales(),
      stats: this.dashboardService.getStats()
    }).subscribe({
      next: ({ products, sales, stats }) => {
        this.stats = stats;
        this.allSales = sales;
        this.totalProducts = stats.totalProducts;
        this.totalSales = stats.totalSales;

        const today = new Date();

        this.salesToday = sales.filter(sale => {
          const saleDate = new Date(sale.createdAt);
          return this.isSameDay(saleDate, today);
        }).length;

        this.salesThisMonth = sales.filter(sale => {
          const saleDate = new Date(sale.createdAt);
          return saleDate.getMonth() === today.getMonth() &&
                 saleDate.getFullYear() === today.getFullYear();
        }).reduce((total, sale) => total + sale.total, 0);

        this.lowStockProductList = products
          .filter(product => product.stock <= 5)
          .sort((a, b) => a.stock - b.stock);

        this.lowStockProducts = this.lowStockProductList.length;

        this.recentSales = [...sales]
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 5);

        this.loading = false;
        this.cdr.detectChanges();
        this.createCharts();
      },
      error: error => {
        console.error('Error cargando dashboard:', error);
        this.errorMessage = 'No se pudieron cargar los datos del dashboard.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private createCharts(): void {
    this.createSalesChart();
    this.createTopProductsChart();
  }

  private createSalesChart(): void {
    if (!this.viewInitialized || this.loading || !this.stats || !this.salesChartCanvas) return;

    this.salesChart?.destroy();

    const labels = this.stats.salesPerMonth.map(m => m.month);
    const values = this.stats.salesPerMonth.map(m => m.total);

    this.salesChart = new Chart(this.salesChartCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Ingresos',
          data: values,
          borderWidth: 1,
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: context => `Ingresos: ${this.formatCurrency(Number(context.raw ?? 0))}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0, minRotation: 0 } },
          y: { beginAtZero: true, ticks: { callback: value => this.formatCompactCurrency(Number(value)) } }
        }
      }
    });
  }

  private createTopProductsChart(): void {
    if (!this.viewInitialized || this.loading || !this.stats || !this.topProductsChartCanvas) return;

    this.topProductsChart?.destroy();

    const labels = this.stats.topProducts.map(p => p.productName);
    const values = this.stats.topProducts.map(p => p.quantitySold);

    this.topProductsChart = new Chart(this.topProductsChartCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Unidades vendidas',
          data: values,
          borderWidth: 1,
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: context => {
                const quantity = Number(context.raw ?? 0);
                const product = this.stats?.topProducts[context.dataIndex];
                if (!product) return `Unidades vendidas: ${quantity}`;
                return [`Unidades vendidas: ${quantity}`, `Ingresos: ${this.formatCurrency(product.revenue)}`];
              }
            }
          }
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 }, title: { display: true, text: 'Unidades vendidas' } },
          y: { grid: { display: false }, ticks: { autoSkip: false } }
        }
      }
    });
  }

  private formatCurrency(value: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);
  }

  private formatCompactCurrency(value: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', notation: 'compact', maximumFractionDigits: 1 }).format(value);
  }

  private isSameDay(firstDate: Date, secondDate: Date): boolean {
    return firstDate.getDate() === secondDate.getDate() &&
           firstDate.getMonth() === secondDate.getMonth() &&
           firstDate.getFullYear() === secondDate.getFullYear();
  }

  getSaleNumber(id: number): string {
    return `#${id.toString().padStart(5, '0')}`;
  }

  get topProduct() {
    return this.stats?.topProducts?.[0];
  }

  get hasTopProduct(): boolean {
    return !!this.topProduct;
  }
}
