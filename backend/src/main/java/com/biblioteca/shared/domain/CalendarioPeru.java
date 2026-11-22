package com.biblioteca.shared.domain;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.MonthDay;
import java.util.Set;

/** Feriados nacionales del Peru. Los cierres locales se configuran por separado. */
public final class CalendarioPeru {
    private static final Set<MonthDay> FIJOS = Set.of(
            MonthDay.of(1,1), MonthDay.of(5,1), MonthDay.of(6,7), MonthDay.of(6,29),
            MonthDay.of(7,23), MonthDay.of(7,28), MonthDay.of(7,29), MonthDay.of(8,6),
            MonthDay.of(8,30), MonthDay.of(10,8), MonthDay.of(11,1), MonthDay.of(12,8),
            MonthDay.of(12,9), MonthDay.of(12,25));
    private CalendarioPeru() { }
    public static boolean esHabil(LocalDate fecha) {
        var dia = fecha.getDayOfWeek();
        var pascua = pascua(fecha.getYear());
        return dia != DayOfWeek.SATURDAY && dia != DayOfWeek.SUNDAY
                && !FIJOS.contains(MonthDay.from(fecha))
                && !fecha.equals(pascua.minusDays(3)) && !fecha.equals(pascua.minusDays(2));
    }
    private static LocalDate pascua(int y) {
        int a=y%19, b=y/100, c=y%100, d=b/4, e=b%4, f=(b+8)/25, g=(b-f+1)/3;
        int h=(19*a+b-d-g+15)%30, i=c/4, k=c%4, l=(32+2*e+2*i-h-k)%7;
        int m=(a+11*h+22*l)/451, n=h+l-7*m+114;
        return LocalDate.of(y, n/31, n%31+1);
    }
}
