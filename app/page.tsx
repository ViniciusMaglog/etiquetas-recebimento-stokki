"use client";

import React, { useState } from 'react';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import bwipjs from 'bwip-js';

interface CsvRow {
  ID: string;
  DESCRICAO: string;
  CAIXA: string;
  DUN: string;
  QUANTIDADE?: string;
}

export default function GeradorEtiquetas() {
  const [csvData, setCsvData] = useState<CsvRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState({ id: '', desc: '', caixa: '', dun: '', qtd: '1' });

  // --- LÓGICA DE TRUNCAR TEXTO ---
  const formatHeaderText = (id: string, desc: string, caixa: string) => {
    const limit = 60; 
    const prefix = `(${id} - `;
    const suffix = `) CAIXA - ${caixa}`;
    
    if ((prefix + desc + suffix).length > limit) {
      const availableSpace = limit - prefix.length - suffix.length - 3;
      const truncatedDesc = desc.substring(0, Math.max(0, availableSpace)) + "...";
      return `${prefix}${truncatedDesc}${suffix}`;
    }
    
    return `${prefix}${desc}${suffix}`;
  };

  const handleAddManual = () => {
    if (!manual.id || !manual.desc || !manual.dun) {
      setError('Preencha Código, Descrição e DUN.');
      return;
    }
    setCsvData([...csvData, {
      ID: manual.id.trim(),
      DESCRICAO: manual.desc.trim().toUpperCase(),
      CAIXA: manual.caixa.trim(),
      DUN: manual.dun.trim(),
      QUANTIDADE: manual.qtd || '1'
    }]);
    // Reseta o formulário mas mantém a quantidade padrão em 1
    setManual({ id: '', desc: '', caixa: '', dun: '', qtd: '1' });
    setError('');
  };

  const downloadTemplate = () => {
    const csvContent = "\uFEFFID;DESCRICAO;CAIXA;DUN;QUANTIDADE\n" +
                       "AGT-MV715;MOTOR VENTILADOR PARA GELADEIRA COM CABO LONGO;1;17898663999140;1";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "modelo_etiquetas.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      Papa.parse(file, {
        header: true, skipEmptyLines: true, delimiter: ";",
        complete: (results: any) => {
          setCsvData(prev => [...prev, ...results.data]);
          event.target.value = '';
        }
      });
    }
  };

  const generatePDF = async () => {
    if (csvData.length === 0) return;
    setLoading(true);

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [100, 30],
    });

    const generateBarcode = (text: string): Promise<string> => {
      return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        bwipjs.toCanvas(canvas, {
          bcid: 'code128', text: text, scale: 3, height: 10, includetext: false,
        });
        resolve(canvas.toDataURL("image/png"));
      });
    };

    let firstPage = true;
    for (const row of csvData) {
      const loopQtd = parseInt(row.QUANTIDADE || '1', 10);
      const headerText = formatHeaderText(row.ID, row.DESCRICAO, row.CAIXA);

      try {
        const barcodeImg = await generateBarcode(row.DUN);
        for (let i = 0; i < loopQtd; i++) {
          if (!firstPage) doc.addPage();
          firstPage = false;

          doc.setFont("Helvetica", "bold");
          doc.setFontSize(8); 
          doc.text(headerText, 50, 4.5, { align: 'center' });

          doc.addImage(barcodeImg, 'PNG', 10, 6, 80, 16);

          doc.setFontSize(14);
          doc.text(row.DUN, 50, 27, { align: 'center' });
        }
      } catch (e) { console.error(e); }
    }

    doc.save("etiquetas_formatadas.pdf");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 flex flex-col items-center">
      <div className="w-full max-w-xl bg-slate-800 p-6 rounded-2xl shadow-2xl border border-slate-700">
        <h1 className="text-xl font-black text-center mb-1">Emissor de Etiquetas DUN</h1>
        <p className="text-xs text-slate-400 mb-6 text-center">Formato 100mm x 30mm | Padrão Recebimento Stokki</p>
        
        {error && <div className="mb-4 p-2 bg-red-500/20 border border-red-500 text-red-200 text-xs rounded text-center">{error}</div>}

        <div className="space-y-3 mb-6">
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Código (SKU)" className="bg-slate-700 p-2 rounded text-sm outline-none border border-transparent focus:border-emerald-500" value={manual.id} onChange={e => setManual({...manual, id: e.target.value})} />
            <input placeholder="DUN " className="bg-slate-700 p-2 rounded text-sm outline-none border border-transparent focus:border-emerald-500" value={manual.dun} onChange={e => setManual({...manual, dun: e.target.value})} />
          </div>
          
          <input placeholder="Descrição do produto" className="w-full bg-slate-700 p-2 rounded text-sm outline-none border border-transparent focus:border-emerald-500" value={manual.desc} onChange={e => setManual({...manual, desc: e.target.value})} />
          
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 ml-1 mb-1">QTD NA CAIXA</span>
              <input placeholder="Ex: 100" className="bg-slate-700 p-2 rounded text-sm outline-none border border-transparent focus:border-emerald-500" value={manual.caixa} onChange={e => setManual({...manual, caixa: e.target.value})} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 ml-1 mb-1">Nº ETIQUETAS (p/ imprimir)</span>
              <input type="number" min="1" className="bg-slate-700 p-2 rounded text-sm outline-none border border-transparent focus:border-emerald-500" value={manual.qtd} onChange={e => setManual({...manual, qtd: e.target.value})} />
            </div>
            <div className="flex flex-col justify-end">
              <button onClick={handleAddManual} className="bg-emerald-600 cursor-pointer hover:bg-emerald-500 font-bold rounded text-sm h-[38px] transition-all">
                + ADICIONAR
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-700 pt-6">
          <button onClick={downloadTemplate} className="bg-slate-700 cursor-pointer hover:bg-slate-600 py-2 rounded text-xs font-bold border border-slate-500">BAIXAR MODELO CSV</button>
          <label className="bg-slate-700 hover:bg-slate-600 py-2 rounded text-xs font-bold border border-slate-500 text-center cursor-pointer">
            IMPORTAR LOTE <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>

        <div className="mt-6 bg-slate-950/50 p-4 rounded-xl flex justify-between items-center text-sm border border-slate-700">
          <div className="flex flex-col">
            <span className="text-slate-500 text-[10px] uppercase font-bold">Total de Itens</span>
            <span className="text-xl font-black text-emerald-400">{csvData.length}</span>
          </div>
          <button onClick={() => setCsvData([])} className="bg-red-500/10 cursor-pointer hover:bg-red-500/20 text-red-400 px-3 py-1 rounded text-xs border border-red-500/50 transition-all">
            Limpar Fila
          </button>
        </div>

        <button 
          onClick={generatePDF} 
          disabled={loading || csvData.length === 0} 
          className="w-full mt-4 bg-blue-600 cursor-pointer hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 py-4 rounded-xl font-black text-md tracking-tight shadow-xl transition-all active:scale-95"
        >
          {loading ? 'GERANDO PDF...' : 'GERAR ETIQUETAS'}
        </button>
      </div>
    </div>
  );
}