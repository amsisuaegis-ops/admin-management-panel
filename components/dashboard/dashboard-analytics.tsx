"use client";

import { useMemo } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";
import {
  flexRender, getCoreRowModel, useReactTable,
  type ColumnDef
} from "@tanstack/react-table";

type AnalyticsProps = {
  students: number | null;
  activeStudents: number | null;
  terms: number | null;
  activeTerms: number | null;
};

type SummaryRow = { module: string; total: number | null; active: number | null; inactive: number | null };

const chartColors = ["#7657d9", "#25a77b"];

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

export default function DashboardAnalytics({ students, activeStudents, terms, activeTerms }: AnalyticsProps) {
  const rows = useMemo<SummaryRow[]>(() => [
    { module: "هنرجویان", total: students, active: activeStudents, inactive: students === null || activeStudents === null ? null : Math.max(0, students - activeStudents) },
    { module: "ترم‌ها", total: terms, active: activeTerms, inactive: terms === null || activeTerms === null ? null : Math.max(0, terms - activeTerms) }
  ], [students, activeStudents, terms, activeTerms]);

  const columns = useMemo<ColumnDef<SummaryRow>[]>(() => [
    { accessorKey: "module", header: "بخش" },
    { accessorKey: "total", header: "کل", cell: info => info.getValue<number | null>() === null ? "—" : fa(info.getValue<number>()) },
    { accessorKey: "active", header: "فعال", cell: info => info.getValue<number | null>() === null ? "—" : fa(info.getValue<number>()) },
    { accessorKey: "inactive", header: "غیرفعال", cell: info => info.getValue<number | null>() === null ? "—" : fa(info.getValue<number>()) }
  ], []);

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() });
  const studentData = students === null || activeStudents === null ? [] : [
    { name: "فعال", value: Math.min(students, activeStudents) },
    { name: "غیرفعال", value: Math.max(0, students - activeStudents) }
  ];
  const termData = terms === null || activeTerms === null ? [] : [
    { name: "فعال", value: Math.min(terms, activeTerms) },
    { name: "غیرفعال", value: Math.max(0, terms - activeTerms) }
  ];
  const hasCharts = studentData.length > 0 || termData.length > 0;

  return (
    <section className="dashboard-analytics">
      <div className="analytics-heading"><div><h2>تحلیل وضعیت مجموعه</h2><p>نمودارها فقط از آمار دریافت‌شده از پایگاه داده ساخته شده‌اند.</p></div></div>
      <div className="analytics-grid">
        <article className="panel analytics-chart-panel">
          <div className="panel-heading"><div><h3>وضعیت هنرجویان</h3><p>مقایسه پرونده‌های فعال و غیرفعال</p></div></div>
          {studentData.length ? <div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={studentData} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)"/><XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false}/><Tooltip formatter={(value) => fa(Number(value))} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--text)" }}/><Bar dataKey="value" name="تعداد" radius={[7,7,0,0]}>{studentData.map((entry, index) => <Cell key={entry.name} fill={chartColors[index]}/>)}</Bar></BarChart></ResponsiveContainer></div> : <div className="analytics-empty">آمار هنرجویان برای رسم نمودار در دسترس نیست.</div>}
        </article>
        <article className="panel analytics-chart-panel">
          <div className="panel-heading"><div><h3>ترکیب وضعیت ترم‌ها</h3><p>سهم ترم‌های فعال از کل ترم‌ها</p></div></div>
          {termData.length ? <div className="analytics-donut-layout"><div className="analytics-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={termData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={3} stroke="none">{termData.map((entry, index) => <Cell key={entry.name} fill={chartColors[index]}/>)}</Pie><Tooltip formatter={(value) => fa(Number(value))} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--text)" }}/></PieChart></ResponsiveContainer><div className="analytics-donut-center"><strong>{fa(terms ?? 0)}</strong><span>کل ترم‌ها</span></div></div><div className="analytics-legend"><span><i style={{ background: chartColors[0] }}/> فعال <b>{fa(termData[0].value)}</b></span><span><i style={{ background: chartColors[1] }}/> غیرفعال <b>{fa(termData[1].value)}</b></span></div></div> : <div className="analytics-empty">آمار ترم‌ها برای رسم نمودار در دسترس نیست.</div>}
        </article>
      </div>
      <article className="panel analytics-table-panel">
        <div className="panel-heading"><div><h3>جدول خلاصه شاخص‌ها</h3><p>نمای جدولی قابل توسعه برای گزارش‌های مدیریتی</p></div></div>
        <div className="table-wrap"><table className="analytics-table"><thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>
      </article>
      {!hasCharts && <p className="analytics-footnote">با اتصال داده‌های بیشتر، نمودارهای تکمیلی نیز در همین بخش نمایش داده می‌شوند.</p>}
    </section>
  );
}
