"use client";

import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency } from "@/lib/utils/pricing";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Layers,
  Settings,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  AlertCircle,
  Sparkles,
  DollarSign,
  Sun,
  ShieldCheck,
  List,
} from "lucide-react";

export interface SerializedPricingVilla {
  _id: string;
  name: string;
  slug: string;
  location: string;
  pricePerNight: number;
  weekendPricePerNight?: number;
  maxGuests: number;
  status: "ACTIVE" | "INACTIVE";
}

interface DailyPriceItem {
  date: string; // YYYY-MM-DD
  dayOfWeek: number;
  price: number;
  ruleType: "DATE_SPECIFIC" | "SEASONAL" | "WEEKEND" | "BASE";
  ruleName: string;
  ruleId?: string;
  isWeekend: boolean;
}

interface SeasonalRuleItem {
  _id: string;
  villaId: string;
  type: string;
  name: string;
  startDate: string;
  endDate: string;
  pricePerNight: number;
  priority: number;
}

interface AdminPricingClientProps {
  initialVillas: SerializedPricingVilla[];
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AdminPricingClient({ initialVillas }: AdminPricingClientProps) {
  const [villas, setVillas] = useState<SerializedPricingVilla[]>(initialVillas);
  const [selectedVillaId, setSelectedVillaId] = useState<string>(
    initialVillas[0]?._id || ""
  );

  const activeVilla = villas.find((v) => v._id === selectedVillaId) || villas[0];

  const now = new Date();
  const [currentYear, setCurrentYear] = useState<number>(now.getUTCFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(now.getUTCMonth() + 1); // 1-12

  const [activeTab, setActiveTab] = useState<"CALENDAR" | "SEASONAL" | "BASE_RATES">("CALENDAR");
  const [calendarViewMode, setCalendarViewMode] = useState<"GRID" | "LIST">("GRID");

  // Calendar matrix state
  const [dailyPrices, setDailyPrices] = useState<DailyPriceItem[]>([]);
  const [seasonalRules, setSeasonalRules] = useState<SeasonalRuleItem[]>([]);
  const [loadingPricing, setLoadingPricing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");

  // Multi-date selection state for bulk update
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [bulkPriceInput, setBulkPriceInput] = useState<string>("");
  const [bulkUpdating, setBulkUpdating] = useState<boolean>(false);

  // Single date modal state
  const [singleDateTarget, setSingleDateTarget] = useState<DailyPriceItem | null>(null);
  const [singleDatePrice, setSingleDatePrice] = useState<number>(0);
  const [singleDateSaving, setSingleDateSaving] = useState<boolean>(false);

  // Seasonal Rule Modal state
  const [isSeasonalModalOpen, setIsSeasonalModalOpen] = useState<boolean>(false);
  const [seasonalName, setSeasonalName] = useState<string>("");
  const [seasonalStartDate, setSeasonalStartDate] = useState<string>("");
  const [seasonalEndDate, setSeasonalEndDate] = useState<string>("");
  const [seasonalPrice, setSeasonalPrice] = useState<number>(0);
  const [seasonalPriority, setSeasonalPriority] = useState<number>(1);
  const [seasonalSaving, setSeasonalSaving] = useState<boolean>(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Base & Weekend rate state
  const [baseRateInput, setBaseRateInput] = useState<number>(activeVilla?.pricePerNight || 0);
  const [weekendRateInput, setWeekendRateInput] = useState<string>(
    activeVilla?.weekendPricePerNight ? String(activeVilla.weekendPricePerNight) : ""
  );
  const [savingBaseRates, setSavingBaseRates] = useState<boolean>(false);

  // Sync active villa rates when villa changes
  useEffect(() => {
    if (activeVilla) {
      setBaseRateInput(activeVilla.pricePerNight);
      setWeekendRateInput(
        activeVilla.weekendPricePerNight ? String(activeVilla.weekendPricePerNight) : ""
      );
    }
  }, [activeVilla]);

  // Fetch Pricing Data for Selected Villa and Month
  const fetchPricingData = useCallback(async () => {
    if (!selectedVillaId) return;
    setLoadingPricing(true);
    setErrorMsg("");

    try {
      const res = await fetch(
        `/api/admin/pricing?villaId=${selectedVillaId}&year=${currentYear}&month=${currentMonth}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load pricing data.");
      }

      setDailyPrices(json.data.days || []);
      setSeasonalRules(
        (json.data.rules || []).filter((r: { type: string }) => r.type === "SEASONAL")
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error loading pricing";
      setErrorMsg(msg);
    } finally {
      setLoadingPricing(false);
    }
  }, [selectedVillaId, currentYear, currentMonth]);

  useEffect(() => {
    fetchPricingData();
    setSelectedDates([]);
  }, [fetchPricingData]);

  // Previous & Next Month Navigation
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Toggle Date Selection for Bulk Edit
  const handleToggleDateSelection = (dateStr: string) => {
    setSelectedDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr]
    );
  };

  const handleSelectAllDaysInMonth = () => {
    if (selectedDates.length === dailyPrices.length) {
      setSelectedDates([]);
    } else {
      setSelectedDates(dailyPrices.map((d) => d.date));
    }
  };

  // Submit Bulk Update
  const handleBulkUpdatePrice = async () => {
    const priceNum = Number(bulkPriceInput);
    if (isNaN(priceNum) || priceNum <= 0) {
      setErrorMsg("Please enter a valid price greater than zero.");
      return;
    }
    if (selectedDates.length === 0) {
      setErrorMsg("Please select at least one date to update.");
      return;
    }

    setBulkUpdating(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/admin/pricing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          villaId: selectedVillaId,
          type: "DATE_SPECIFIC",
          pricePerNight: priceNum,
          dates: selectedDates,
          name: "Bulk Date Override",
          priority: 2,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update bulk prices.");
      }

      setSuccessMsg(`Successfully updated price for ${selectedDates.length} date(s).`);
      setSelectedDates([]);
      setBulkPriceInput("");
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Bulk update failed";
      setErrorMsg(msg);
    } finally {
      setBulkUpdating(false);
    }
  };

  // Open Single Date Edit Dialog
  const handleOpenSingleDate = (dayItem: DailyPriceItem) => {
    setSingleDateTarget(dayItem);
    setSingleDatePrice(dayItem.price);
  };

  // Save Single Date Price Override
  const handleSaveSingleDate = async () => {
    if (!singleDateTarget) return;
    if (singleDatePrice <= 0) {
      setErrorMsg("Price must be greater than zero.");
      return;
    }

    setSingleDateSaving(true);
    setErrorMsg("");

    try {
      const res = await fetch(`/api/admin/pricing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          villaId: selectedVillaId,
          type: "DATE_SPECIFIC",
          pricePerNight: singleDatePrice,
          startDate: singleDateTarget.date,
          endDate: singleDateTarget.date,
          name: "Date Specific Rate",
          priority: 2,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save date price.");
      }

      setSuccessMsg(`Price updated for ${singleDateTarget.date}.`);
      setSingleDateTarget(null);
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving rate";
      setErrorMsg(msg);
    } finally {
      setSingleDateSaving(false);
    }
  };

  // Remove Single Date Override (Reverts to Seasonal / Weekend / Base)
  const handleRemoveSingleDateOverride = async () => {
    if (!singleDateTarget || !singleDateTarget.ruleId) return;

    setSingleDateSaving(true);
    setErrorMsg("");

    try {
      const res = await fetch(`/api/admin/pricing/rules/${singleDateTarget.ruleId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to remove override.");
      }

      setSuccessMsg(`Override removed. Date reverted to standard rate.`);
      setSingleDateTarget(null);
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error removing override";
      setErrorMsg(msg);
    } finally {
      setSingleDateSaving(false);
    }
  };

  // Save Villa Base & Weekend Rates
  const handleSaveBaseRates = async () => {
    if (baseRateInput <= 0) {
      setErrorMsg("Base rate must be greater than zero.");
      return;
    }

    setSavingBaseRates(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/admin/villas/${selectedVillaId}/pricing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pricePerNight: baseRateInput,
          weekendPricePerNight: weekendRateInput ? Number(weekendRateInput) : null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update rates.");
      }

      setVillas((prev) =>
        prev.map((v) =>
          v._id === selectedVillaId
            ? {
                ...v,
                pricePerNight: baseRateInput,
                weekendPricePerNight: weekendRateInput ? Number(weekendRateInput) : undefined,
              }
            : v
        )
      );

      setSuccessMsg("Base and weekend rates updated successfully.");
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving rates";
      setErrorMsg(msg);
    } finally {
      setSavingBaseRates(false);
    }
  };

  // Save or Create Seasonal Rule
  const handleSaveSeasonalRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seasonalName.trim() || !seasonalStartDate || !seasonalEndDate || seasonalPrice <= 0) {
      setErrorMsg("Please complete all seasonal rule fields with a valid price.");
      return;
    }

    setSeasonalSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let res;
      if (editingRuleId) {
        res = await fetch(`/api/admin/pricing/rules/${editingRuleId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: seasonalName.trim(),
            startDate: seasonalStartDate,
            endDate: seasonalEndDate,
            pricePerNight: seasonalPrice,
            priority: seasonalPriority,
          }),
        });
      } else {
        res = await fetch(`/api/admin/pricing`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            villaId: selectedVillaId,
            type: "SEASONAL",
            name: seasonalName.trim(),
            startDate: seasonalStartDate,
            endDate: seasonalEndDate,
            pricePerNight: seasonalPrice,
            priority: seasonalPriority,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save seasonal rule.");
      }

      setSuccessMsg(`Seasonal pricing rule saved successfully.`);
      setIsSeasonalModalOpen(false);
      setEditingRuleId(null);
      setSeasonalName("");
      setSeasonalStartDate("");
      setSeasonalEndDate("");
      setSeasonalPrice(0);
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving seasonal rule";
      setErrorMsg(msg);
    } finally {
      setSeasonalSaving(false);
    }
  };

  // Delete Seasonal Rule
  const handleDeleteRule = async (ruleId: string) => {
    if (!confirm("Are you sure you want to delete this seasonal pricing rule?")) return;

    try {
      const res = await fetch(`/api/admin/pricing/rules/${ruleId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete rule.");
      }
      setSuccessMsg("Seasonal rule removed.");
      await fetchPricingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error deleting rule";
      setErrorMsg(msg);
    }
  };

  // Helper for rule badge styling
  const renderRuleBadge = (type: DailyPriceItem["ruleType"]) => {
    switch (type) {
      case "DATE_SPECIFIC":
        return (
          <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold rounded-md uppercase tracking-wider bg-[#EFA1AA]/20 text-[#A84A5B] dark:text-[#EFA1AA] border border-[#EFA1AA]/40 whitespace-nowrap">
            <span className="hidden sm:inline">Special Date</span>
            <span className="sm:hidden">Special</span>
          </span>
        );
      case "SEASONAL":
        return (
          <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold rounded-md uppercase tracking-wider bg-[#D9822B]/15 text-[#B26417] dark:text-[#D9822B] border border-[#D9822B]/35 whitespace-nowrap">
            Seasonal
          </span>
        );
      case "WEEKEND":
        return (
          <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold rounded-md uppercase tracking-wider bg-[#3F7658]/15 text-[#2E5841] dark:text-[#529E74] border border-[#3F7658]/35 whitespace-nowrap">
            Weekend
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold rounded-md uppercase tracking-wider bg-[#8A8782]/10 text-[#66635F] dark:text-[#BDB8B0] border border-[#DAD7D1] dark:border-[#383633] whitespace-nowrap">
            Base
          </span>
        );
    }
  };

  // Calendar Blank Padding for month grid
  const firstDayOfWeek = dailyPrices.length > 0 ? dailyPrices[0].dayOfWeek : 0;
  const blankDays = Array.from({ length: firstDayOfWeek });

  return (
    <div className="space-y-6">
      {/* Alert Banners */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#C94A4A]/10 border border-[#C94A4A]/30 text-[#C94A4A] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg("")} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-[#3F7658]/10 border border-[#3F7658]/30 text-[#3F7658] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg("")} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Villa Selector & Tab Navigation Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs">
        {/* Villa Select Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 w-full lg:w-auto">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] whitespace-nowrap">
            Select Villa:
          </span>
          <select
            value={selectedVillaId}
            onChange={(e) => setSelectedVillaId(e.target.value)}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] font-serif text-xs sm:text-sm font-bold text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020] cursor-pointer truncate"
          >
            {villas.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name} ({formatCurrency(v.pricePerNight)} / night)
              </option>
            ))}
          </select>
        </div>

        {/* View Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] overflow-x-auto scrollbar-none w-full lg:w-auto">
          <button
            onClick={() => setActiveTab("CALENDAR")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
              activeTab === "CALENDAR"
                ? "bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] shadow-xs font-bold"
                : "text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8]"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Daily Calendar</span>
          </button>

          <button
            onClick={() => setActiveTab("SEASONAL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
              activeTab === "SEASONAL"
                ? "bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] shadow-xs font-bold"
                : "text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Seasonal ({seasonalRules.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("BASE_RATES")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
              activeTab === "BASE_RATES"
                ? "bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] shadow-xs font-bold"
                : "text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8]"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Base &amp; Weekend</span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: DAILY CALENDAR & BULK PRICING ================= */}
      {activeTab === "CALENDAR" && (
        <div className="space-y-4">
          {/* Calendar Header with Navigation, View Switcher and Legend */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] space-y-3">
            {/* Top Row: Month Navigation, View Switcher & Selection */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Month / Year Switcher */}
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <button
                  onClick={handlePrevMonth}
                  className="p-2 rounded-lg border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:bg-[#F7F6F3] dark:hover:bg-[#171717] cursor-pointer"
                  title="Previous Month"
                  aria-label="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="font-serif text-base sm:text-xl font-bold text-[#202020] dark:text-[#FCFBF8] min-w-[140px] sm:min-w-[180px] text-center">
                  {MONTH_NAMES[currentMonth - 1]} {currentYear}
                </h2>
                <button
                  onClick={handleNextMonth}
                  className="p-2 rounded-lg border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:bg-[#F7F6F3] dark:hover:bg-[#171717] cursor-pointer"
                  title="Next Month"
                  aria-label="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* View Switcher (Grid / List) & Select All Days */}
              <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                <div className="flex items-center p-0.5 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633]">
                  <button
                    onClick={() => setCalendarViewMode("GRID")}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      calendarViewMode === "GRID"
                        ? "bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] shadow-xs font-bold"
                        : "text-[#66635F] dark:text-[#BDB8B0]"
                    }`}
                    title="Grid Calendar View"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Grid</span>
                  </button>
                  <button
                    onClick={() => setCalendarViewMode("LIST")}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      calendarViewMode === "LIST"
                        ? "bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] shadow-xs font-bold"
                        : "text-[#66635F] dark:text-[#BDB8B0]"
                    }`}
                    title="Day-by-Day List View"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>List</span>
                  </button>
                </div>

                <button
                  onClick={handleSelectAllDaysInMonth}
                  className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {selectedDates.length === dailyPrices.length ? "Deselect All" : "Select Entire Month"}
                </button>
              </div>
            </div>

            {/* Pricing Hierarchy Legend */}
            <div className="pt-2 border-t border-[#E8E8E8] dark:border-[#383633] flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mr-1">
                Priority:
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFA1AA]/20 text-[#A84A5B] dark:text-[#EFA1AA] font-semibold">
                1. Special Date
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D9822B]/15 text-[#B26417] dark:text-[#D9822B] font-semibold">
                2. Seasonal
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#3F7658]/15 text-[#2E5841] dark:text-[#529E74] font-semibold">
                3. Weekend
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#8A8782]/10 text-[#66635F] dark:text-[#BDB8B0] font-semibold">
                4. Base
              </span>
            </div>
          </div>

          {/* Sticky Bulk Action Floating Banner (when dates are selected) */}
          {selectedDates.length > 0 && (
            <div className="sticky top-20 z-20 p-3 sm:p-4 rounded-xl bg-[#202020] text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFA1AA]/20 text-[#EFA1AA] text-xs font-bold uppercase tracking-wider">
                  {selectedDates.length} Date{selectedDates.length > 1 ? "s" : ""} Selected
                </span>
                <button
                  onClick={() => setSelectedDates([])}
                  className="sm:hidden text-xs text-[#BDB8B0] hover:text-white underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-40">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#8A8782]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="1"
                    placeholder="New price"
                    value={bulkPriceInput}
                    onChange={(e) => setBulkPriceInput(e.target.value)}
                    className="w-full pl-6 pr-2.5 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-xs font-bold placeholder-[#8A8782] focus:outline-none focus:ring-1 focus:ring-[#EFA1AA]"
                  />
                </div>

                <button
                  onClick={handleBulkUpdatePrice}
                  disabled={bulkUpdating}
                  className="px-3.5 py-2 rounded-lg bg-[#EFA1AA] hover:bg-[#E58893] text-[#202020] text-xs font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all flex-shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{bulkUpdating ? "Applying..." : "Apply Price"}</span>
                </button>

                <button
                  onClick={() => setSelectedDates([])}
                  className="hidden sm:inline-block px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Calendar Display Container (Grid or List) */}
          <div className="p-3 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs">
            {loadingPricing ? (
              <div className="py-20 flex flex-col items-center justify-center gap-2">
                <div className="w-7 h-7 border-2 border-[#202020] dark:border-[#EFA1AA] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-[#66635F] dark:text-[#BDB8B0]">
                  Loading effective daily rates...
                </span>
              </div>
            ) : calendarViewMode === "GRID" ? (
              <div>
                {/* Mobile horizontal scroll hint */}
                <div className="flex sm:hidden items-center justify-between text-[11px] text-[#8A8782] dark:text-[#BDB8B0] mb-2 px-1">
                  <span>← Swipe horizontally for all 7 days →</span>
                  <button
                    onClick={() => setCalendarViewMode("LIST")}
                    className="text-[#202020] dark:text-[#EFA1AA] font-bold underline cursor-pointer"
                  >
                    Switch to List
                  </button>
                </div>

                <div className="overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin">
                  <div className="min-w-[620px] sm:min-w-0">
                    {/* Weekday Column Headers */}
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 text-center">
                      {WEEKDAY_NAMES.map((name, i) => (
                        <div
                          key={name}
                          className={`text-[11px] font-bold uppercase tracking-wider py-1.5 ${
                            i === 5 || i === 6
                              ? "text-[#3F7658] dark:text-[#529E74]"
                              : "text-[#66635F] dark:text-[#BDB8B0]"
                          }`}
                        >
                          {name}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                      {/* Empty cells before month start */}
                      {blankDays.map((_, i) => (
                        <div
                          key={`blank-${i}`}
                          className="h-24 sm:h-28 rounded-xl bg-[#F7F6F3]/50 dark:bg-[#171717]/50 border border-dashed border-[#DAD7D1]/50 dark:border-[#383633]/50 opacity-40"
                        />
                      ))}

                      {/* Day Tiles */}
                      {dailyPrices.map((day) => {
                        const dayNum = parseInt(day.date.split("-")[2], 10);
                        const isSelected = selectedDates.includes(day.date);

                        return (
                          <div
                            key={day.date}
                            className={`h-24 sm:h-28 p-2 sm:p-2.5 rounded-xl border transition-all flex flex-col justify-between cursor-pointer select-none relative group ${
                              isSelected
                                ? "bg-[#202020]/5 dark:bg-[#FCFBF8]/10 border-[#202020] dark:border-[#EFA1AA] shadow-sm ring-1 ring-[#202020] dark:ring-[#EFA1AA]"
                                : "bg-[#F7F6F3] dark:bg-[#171717] border-[#E8E8E8] dark:border-[#383633] hover:border-[#DAD7D1] dark:hover:border-[#555]"
                            }`}
                            onClick={() => handleToggleDateSelection(day.date)}
                          >
                            {/* Top Bar: Date Number + Selection Checkbox */}
                            <div className="flex items-center justify-between">
                              <span
                                className={`text-xs sm:text-sm font-bold ${
                                  day.isWeekend
                                    ? "text-[#3F7658] dark:text-[#529E74]"
                                    : "text-[#202020] dark:text-[#FCFBF8]"
                                }`}
                              >
                                {dayNum}
                              </span>

                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  handleToggleDateSelection(day.date);
                                }}
                                className="w-3.5 h-3.5 sm:w-4 sm:h-4 accent-[#202020] dark:accent-[#EFA1AA] cursor-pointer"
                              />
                            </div>

                            {/* Middle: Effective Price */}
                            <div className="my-auto">
                              <div className="font-sans text-xs sm:text-sm font-extrabold text-[#202020] dark:text-[#FCFBF8] leading-tight truncate">
                                {formatCurrency(day.price)}
                              </div>
                            </div>

                            {/* Bottom Bar: Rule Badge & Quick Edit Button */}
                            <div className="flex items-center justify-between gap-1">
                              <div className="truncate">{renderRuleBadge(day.ruleType)}</div>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenSingleDate(day);
                                }}
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-white dark:hover:bg-[#202020] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] cursor-pointer"
                                title="Edit this date price"
                                aria-label={`Edit price for ${day.date}`}
                              >
                                <Edit2 className="w-3 h-3 text-[#EFA1AA]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* LIST VIEW (Optimized for Mobile) */
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#66635F] dark:text-[#BDB8B0] pb-2 border-b border-[#E8E8E8] dark:border-[#383633]">
                  <span>{dailyPrices.length} Dates in {MONTH_NAMES[currentMonth - 1]}</span>
                  <span>Tap to select, or edit rate</span>
                </div>

                <div className="divide-y divide-[#E8E8E8]/60 dark:divide-[#383633]">
                  {dailyPrices.map((day) => {
                    const isSelected = selectedDates.includes(day.date);
                    const dateParts = day.date.split("-");
                    const dayNum = parseInt(dateParts[2], 10);
                    const weekdayName = WEEKDAY_NAMES[day.dayOfWeek];

                    return (
                      <div
                        key={day.date}
                        onClick={() => handleToggleDateSelection(day.date)}
                        className={`py-3 px-2 rounded-xl flex items-center justify-between gap-3 cursor-pointer select-none transition-colors ${
                          isSelected
                            ? "bg-[#202020]/5 dark:bg-[#FCFBF8]/10"
                            : "hover:bg-[#F7F6F3] dark:hover:bg-[#171717]"
                        }`}
                      >
                        {/* Left: Checkbox + Date + Rule Badge */}
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleToggleDateSelection(day.date);
                            }}
                            className="w-4 h-4 accent-[#202020] dark:accent-[#EFA1AA] cursor-pointer flex-shrink-0"
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-[#202020] dark:text-[#FCFBF8]">
                                {dayNum} {MONTH_NAMES[currentMonth - 1].slice(0, 3)}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                  day.isWeekend
                                    ? "bg-[#3F7658]/15 text-[#3F7658] dark:text-[#529E74]"
                                    : "text-[#66635F] dark:text-[#BDB8B0]"
                                }`}
                              >
                                {weekdayName}
                              </span>
                            </div>
                            <div className="mt-1">{renderRuleBadge(day.ruleType)}</div>
                          </div>
                        </div>

                        {/* Right: Effective Nightly Price + Edit Button */}
                        <div className="flex items-center gap-2.5 flex-shrink-0">
                          <div className="text-right">
                            <div className="font-sans text-sm font-extrabold text-[#202020] dark:text-[#FCFBF8]">
                              {formatCurrency(day.price)}
                            </div>
                            <div className="text-[10px] text-[#66635F] dark:text-[#BDB8B0]">per night</div>
                          </div>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenSingleDate(day);
                            }}
                            className="p-2 rounded-lg border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:bg-white dark:hover:bg-[#202020] hover:text-[#EFA1AA] transition-colors cursor-pointer"
                            title="Edit this date price"
                            aria-label={`Edit rate for ${day.date}`}
                          >
                            <Edit2 className="w-3.5 h-3.5 text-[#EFA1AA]" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: SEASONAL PRICING RULES ================= */}
      {activeTab === "SEASONAL" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633]">
            <div>
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                Seasonal &amp; Special-Date Pricing Rules
              </h2>
              <p className="text-xs text-[#66635F] dark:text-[#BDB8B0]">
                Configure peak periods, festivals (e.g. Diwali, Christmas), and summer rates for {activeVilla.name}.
              </p>
            </div>

            <button
              onClick={() => {
                setEditingRuleId(null);
                setSeasonalName("");
                setSeasonalStartDate("");
                setSeasonalEndDate("");
                setSeasonalPrice(activeVilla.pricePerNight);
                setSeasonalPriority(1);
                setIsSeasonalModalOpen(true);
              }}
              className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#202020] hover:bg-[#171717] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 text-[#EFA1AA]" />
              <span>Add Seasonal Rule</span>
            </button>
          </div>

          {seasonalRules.length === 0 ? (
            <div className="p-8 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] space-y-3">
              <Sparkles className="w-8 h-8 text-[#EFA1AA] mx-auto opacity-70" />
              <h3 className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                No Seasonal Pricing Rules Configured
              </h3>
              <p className="text-xs text-[#66635F] dark:text-[#BDB8B0] max-w-md mx-auto">
                All dates for this villa currently fall back to the base rate or weekend rates. Add seasonal rules to charge higher rates during high demand windows.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {seasonalRules.map((rule) => (
                <div
                  key={rule._id}
                  className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#D9822B]/15 text-[#B26417] dark:text-[#D9822B]">
                        Seasonal Tier (Priority: {rule.priority})
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8] mt-1">
                        {rule.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditingRuleId(rule._id);
                          setSeasonalName(rule.name);
                          setSeasonalStartDate(rule.startDate.split("T")[0]);
                          setSeasonalEndDate(rule.endDate.split("T")[0]);
                          setSeasonalPrice(rule.pricePerNight);
                          setSeasonalPriority(rule.priority || 1);
                          setIsSeasonalModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg border border-[#DAD7D1] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-white cursor-pointer"
                        title="Edit rule"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteRule(rule._id)}
                        className="p-1.5 rounded-lg border border-[#C94A4A]/30 text-[#C94A4A] hover:bg-[#C94A4A]/10 cursor-pointer"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0]">
                        Effective Window
                      </span>
                      <p className="font-medium text-[#202020] dark:text-[#FCFBF8] mt-0.5 break-words">
                        {new Date(rule.startDate).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        →{" "}
                        {new Date(rule.endDate).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0]">
                        Seasonal Nightly Rate
                      </span>
                      <p className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8] mt-0.5">
                        {formatCurrency(rule.pricePerNight)}
                        <span className="text-xs font-normal text-[#66635F] dark:text-[#BDB8B0] ml-1">
                          / night
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: BASE & WEEKEND RATES ================= */}
      {activeTab === "BASE_RATES" && (
        <div className="max-w-2xl p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs space-y-6">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
              Standard Base &amp; Weekend Nightly Rates
            </h2>
            <p className="text-xs text-[#66635F] dark:text-[#BDB8B0] mt-0.5">
              Set the foundational nightly tariff for {activeVilla.name}. These rates are used whenever no date-specific or seasonal rules apply.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            {/* Weekday Base Rate */}
            <div className="p-4 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#202020] dark:text-[#FCFBF8] block">
                Weekday Base Rate (Sunday through Thursday nights)
              </label>
              <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0]">
                This is the standard baseline price per night for the property.
              </p>
              <div className="flex items-center gap-2 w-full sm:max-w-xs pt-1">
                <span className="font-bold text-sm text-[#202020] dark:text-[#FCFBF8]">₹</span>
                <input
                  type="number"
                  min="1"
                  value={baseRateInput}
                  onChange={(e) => setBaseRateInput(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#202020] border border-[#DAD7D1] dark:border-[#383633] font-bold text-sm text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                />
              </div>
            </div>

            {/* Weekend Rate */}
            <div className="p-4 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#3F7658] dark:text-[#529E74] block">
                Weekend Nightly Rate (Friday and Saturday nights)
              </label>
              <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0]">
                Optional surcharge for weekend nights. If blank or 0, the weekday base rate is used.
              </p>
              <div className="flex items-center gap-2 w-full sm:max-w-xs pt-1">
                <span className="font-bold text-sm text-[#202020] dark:text-[#FCFBF8]">₹</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Same as base rate"
                  value={weekendRateInput}
                  onChange={(e) => setWeekendRateInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#202020] border border-[#DAD7D1] dark:border-[#383633] font-bold text-sm text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleSaveBaseRates}
              disabled={savingBaseRates}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#202020] hover:bg-[#171717] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all"
            >
              <Check className="w-4 h-4 text-[#EFA1AA]" />
              <span>{savingBaseRates ? "Saving..." : "Save Baseline Rates"}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT SINGLE DATE OVERRIDE ================= */}
      {singleDateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md p-4 sm:p-6 max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-2xl space-y-4 sm:space-y-5 my-auto">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#EFA1AA]">
                  Date Rate Override
                </span>
                <h3 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                  {new Date(singleDateTarget.date).toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
              </div>

              <button
                onClick={() => setSingleDateTarget(null)}
                className="p-1 rounded-lg text-[#66635F] hover:text-[#202020] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#66635F] dark:text-[#BDB8B0]">Currently Evaluated Rule:</span>
                <span className="font-semibold">{singleDateTarget.ruleName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66635F] dark:text-[#BDB8B0]">Effective Nightly Rate:</span>
                <span className="font-bold text-[#202020] dark:text-[#FCFBF8]">
                  {formatCurrency(singleDateTarget.price)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#202020] dark:text-[#FCFBF8] block">
                Set Custom Price for This Night
              </label>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base text-[#202020] dark:text-[#FCFBF8]">₹</span>
                <input
                  type="number"
                  min="1"
                  value={singleDatePrice}
                  onChange={(e) => setSingleDatePrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] font-bold text-base text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
              {singleDateTarget.ruleType === "DATE_SPECIFIC" && singleDateTarget.ruleId ? (
                <button
                  type="button"
                  onClick={handleRemoveSingleDateOverride}
                  disabled={singleDateSaving}
                  className="text-xs text-[#C94A4A] hover:underline font-semibold cursor-pointer text-center sm:text-left py-1"
                >
                  Remove Override (Reset)
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 justify-end w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setSingleDateTarget(null)}
                  className="flex-1 sm:flex-none px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveSingleDate}
                  disabled={singleDateSaving}
                  className="flex-1 sm:flex-none px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl bg-[#202020] hover:bg-[#171717] text-white cursor-pointer shadow-xs text-center"
                >
                  {singleDateSaving ? "Saving..." : "Save Override"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE/EDIT SEASONAL RULE ================= */}
      {isSeasonalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveSeasonalRule}
            className="w-full max-w-md p-4 sm:p-6 max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D9822B]">
                  Seasonal Rule Config
                </span>
                <h3 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                  {editingRuleId ? "Edit Seasonal Pricing Rule" : "New Seasonal Pricing Rule"}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsSeasonalModalOpen(false)}
                className="p-1 rounded-lg text-[#66635F] hover:text-[#202020] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1">
                  Rule Name (e.g., Diwali Festive Peak, Winter Season)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Festive Season Rate"
                  value={seasonalName}
                  onChange={(e) => setSeasonalName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-sm font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={seasonalStartDate}
                    onChange={(e) => setSeasonalStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={seasonalEndDate}
                    onChange={(e) => setSeasonalEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1">
                    Nightly Rate (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={seasonalPrice || ""}
                    onChange={(e) => setSeasonalPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-sm font-bold text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1">
                    Priority Tier (0-10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={seasonalPriority}
                    onChange={(e) => setSeasonalPriority(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-sm font-bold text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:ring-1 focus:ring-[#202020]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8E8E8] dark:border-[#383633]">
              <button
                type="button"
                onClick={() => setIsSeasonalModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={seasonalSaving}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl bg-[#202020] hover:bg-[#171717] text-white cursor-pointer shadow-xs"
              >
                {seasonalSaving ? "Saving..." : "Save Rule"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
