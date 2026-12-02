'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import Calendar from '../../components/Calendar';

export default function CalendarPage() {
  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Calendar" />
      <Breadcrumb />
      <div className="px-6 py-6">
        <Calendar className="max-w-7xl mx-auto" />
      </div>
    </div>
  );
}
