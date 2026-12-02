'use client';

import React from 'react';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { GraphingCalculator } from '../../../components/DesmosCalculator';

export default function GraphingCalculatorPage() {
  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Graphing Calculator" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">
          <div style={{ height: '600px' }}>
            <GraphingCalculator />
          </div>
        </div>
      </div>
    </div>
  );
}
