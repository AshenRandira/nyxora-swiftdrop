'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ExternalLink,
  MapPin,
  Package,
  RefreshCw,
  Search,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import TrackingMilestoneStepper from '@/components/tracking/TrackingMilestoneStepper';
import TrackingTimeline from '@/components/tracking/TrackingTimeline';
import LiveConnectionBadge from '@/components/tracking/LiveConnectionBadge';
import Spinner from '@/components/ui/Spinner';
import { useParcelTracking } from '@/hooks/useParcelTracking';
import { useParcelWebSocket } from '@/lib/websocket';
import { getCustomerOrders } from '@/services/parcelService';
import type { OrderSummary } from '@/types/order';
import type { ParcelTrackingResponse, ParcelTrackingUpdate } from '@/types/tracking';

function CustomerTrackViewer({
  activeCode,
  onSelectCode,
}: {
  activeCode: string;
  onSelectCode: (code: string) => void;
}) {
  const {
    tracking: initialTracking,
    loading,
    error,
    refetchTracking,
  } = useParcelTracking(activeCode);
  const [tracking, setTracking] = useState<ParcelTrackingResponse | null>(null);

  useEffect(() => {
    setTracking(initialTracking);
  }, [initialTracking]);

  const handleLiveUpdate = useCallback((update: ParcelTrackingUpdate) => {
    setTracking((current) => {
      if (!current || update.trackingNumber !== current.trackingNumber) {
        return current;
      }
      const alreadyRecorded = current.timeline.some(
        (entry) =>
          entry.status === update.currentStatus &&
          entry.timestamp === update.timestamp
      );
      return {
        ...current,
        currentStatus: update.currentStatus,
        maskedRecipientName:
          update.recipientNameMasked || current.maskedRecipientName,
        timeline: alreadyRecorded
          ? current.timeline
          : [
              ...current.timeline,
              {
                status: update.currentStatus,
                timestamp: update.timestamp,
                deliveryNote: update.deliveryNote,
              },
            ],
      };
    });
  }, []);

  const connectionStatus = useParcelWebSocket(activeCode, handleLiveUpdate);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-10 flex items-center justify-center gap-3 text-sm font-semibold text-slate-600 shadow-2xs">
        <Spinner size="md" />
        <span>Fetching live tracking timeline for {activeCode}...</span>
      </div>
    );
  }

  if (error || !tracking) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center shadow-2xs space-y-4">
        <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Package className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Unable to load tracking details
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {error || `No consignment found matching "${activeCode}".`}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => void refetchTracking()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectCode('')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-mono font-extrabold text-slate-900 tracking-tight">
                {tracking.trackingNumber}
              </h2>
              <LiveConnectionBadge status={connectionStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Real-time shipment status and chronological milestone history
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <div className="rounded-xl bg-blue-50 border border-blue-100 px-3.5 py-2 text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-blue-600">
                Current Status
              </span>
              <span className="text-xs font-extrabold text-slate-900">
                {tracking.currentStatus.replaceAll('_', ' ')}
              </span>
            </div>

            <Link
              href={`/track/${encodeURIComponent(tracking.trackingNumber)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Shareable Public View</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </Link>
          </div>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 border border-slate-100">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <p className="font-semibold text-slate-500">Route</p>
              <p className="mt-0.5 font-bold text-slate-800">
                {tracking.originZoneName} &rarr; {tracking.destinationZoneName}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="font-semibold text-slate-500">Recipient</p>
            <p className="mt-0.5 font-bold text-slate-800">
              {tracking.maskedRecipientName} &middot; {tracking.maskedRecipientPhone}
            </p>
          </div>
        </div>
      </div>

      <TrackingMilestoneStepper currentStatus={tracking.currentStatus} />
      <TrackingTimeline entries={tracking.timeline} />
    </div>
  );
}

function CustomerTrackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get('code') ?? '').trim().toUpperCase();

  const [inputCode, setInputCode] = useState<string>(initialCode);
  const [activeCode, setActiveCode] = useState<string>(initialCode);
  const [recentOrders, setRecentOrders] = useState<OrderSummary[]>([]);
  const [loadingRecent, setLoadingRecent] = useState<boolean>(true);

  useEffect(() => {
    const paramCode = (searchParams.get('code') ?? '').trim().toUpperCase();
    setInputCode(paramCode);
    setActiveCode(paramCode);
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    const loadRecent = async () => {
      try {
        const res = await getCustomerOrders({ page: 0, size: 5 });
        if (mounted) {
          setRecentOrders(res.content ?? []);
        }
      } catch {
        // Recent shortcuts are optional convenience helpers
      } finally {
        if (mounted) {
          setLoadingRecent(false);
        }
      }
    };
    void loadRecent();
    return () => {
      mounted = false;
    };
  }, []);

  const selectTrackingCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      setInputCode(normalized);
      setActiveCode(normalized);
      if (normalized) {
        router.replace(`/customer/track?code=${encodeURIComponent(normalized)}`);
      } else {
        router.replace('/customer/track');
      }
    },
    [router]
  );

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    selectTrackingCode(inputCode);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Track Parcel
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Monitor real-time delivery milestones with live WebSocket updates
            </p>
          </div>
        </div>

        <Link
          href="/customer/history"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto"
        >
          View Shipment History
        </Link>
      </div>

      {/* Search Card + Recent Orders Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Enter tracking number (e.g. SD-20261109-AA6YTF)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={!inputCode.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>Track Shipment</span>
          </button>
        </form>

        {/* Quick-select recent customer shipments */}
        {!loadingRecent && recentOrders.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
              Recent Shipments:
            </span>
            {recentOrders.map((order) => {
              const isSelected = activeCode === order.trackingNumber;
              return (
                <button
                  key={order.parcelId}
                  type="button"
                  onClick={() => selectTrackingCode(order.trackingNumber)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{order.trackingNumber}</span>
                  <span className="font-sans text-[10px] font-medium text-slate-500">
                    ({order.destinationZoneName})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Tracking Result or Prompt */}
      {activeCode ? (
        <CustomerTrackViewer
          activeCode={activeCode}
          onSelectCode={selectTrackingCode}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <h2 className="text-sm font-bold text-slate-800">
            Enter a tracking number to inspect live parcel progress
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Select one of your recent shipments above or paste any SwiftDrop
            tracking number to view milestones and real-time updates.
          </p>
        </div>
      )}
    </div>
  );
}

export default function CustomerTrackPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 gap-3 text-sm font-semibold text-slate-600">
            <Spinner size="md" />
            <span>Loading tracking portal...</span>
          </div>
        }
      >
        <CustomerTrackContent />
      </Suspense>
    </AppShell>
  );
}
