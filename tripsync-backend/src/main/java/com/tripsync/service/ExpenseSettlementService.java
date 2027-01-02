package com.tripsync.service;

import com.tripsync.domain.TripExpense;
import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.SettlementDto;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class ExpenseSettlementService {

    private static final double EPS = 0.5;

    /**
     * Computes simplified "Who Pays Whom" settlements across trip participants
     * using DFS debt simplification to minimize the total number of transactions.
     */
    public List<SettlementDto> computeSettlements(List<TripExpense> expenses, List<User> participants) {
        if (expenses.isEmpty() || participants.size() < 2) {
            return List.of();
        }

        double total = expenses.stream().mapToDouble(TripExpense::getAmountInr).sum();
        double fairShare = total / participants.size();

        Map<String, Double> paidByName = new LinkedHashMap<>();
        for (User u : participants) {
            paidByName.put(u.getFullName(), 0.0);
        }
        for (TripExpense e : expenses) {
            paidByName.merge(e.getPaidBy().getFullName(), e.getAmountInr(), Double::sum);
        }

        List<String> names = new ArrayList<>();
        List<Double> nonZero = new ArrayList<>();
        for (var entry : paidByName.entrySet()) {
            double net = entry.getValue() - fairShare;
            if (Math.abs(net) >= EPS) {
                names.add(entry.getKey());
                nonZero.add(net);
            }
        }

        int n = nonZero.size();
        if (n < 2) {
            return List.of();
        }

        if (n > 12) {
            return greedySettle(names, nonZero);
        }

        double[] bal = new double[n];
        for (int i = 0; i < n; i++) {
            bal[i] = nonZero.get(i);
        }

        List<SettlementDto> best = new ArrayList<>();
        dfsSettle(0, bal, names, new ArrayList<>(), best);
        return best;
    }

    private void dfsSettle(
            int start,
            double[] bal,
            List<String> names,
            List<SettlementDto> current,
            List<SettlementDto> best
    ) {
        while (start < bal.length && Math.abs(bal[start]) < EPS) {
            start++;
        }
        if (start == bal.length) {
            if (best.isEmpty() || current.size() < best.size()) {
                best.clear();
                best.addAll(current);
            }
            return;
        }
        if (!best.isEmpty() && current.size() >= best.size()) {
            return;
        }

        double curVal = bal[start];
        Set<Long> seenPartnerAmounts = new HashSet<>();

        for (int i = start + 1; i < bal.length; i++) {
            if (curVal * bal[i] >= 0 || Math.abs(bal[i]) < EPS) {
                continue;
            }
            long roundedKey = Math.round(bal[i] * 100.0);
            if (!seenPartnerAmounts.add(roundedKey)) {
                continue;
            }

            double settle = Math.min(Math.abs(curVal), Math.abs(bal[i]));
            String from = curVal < 0 ? names.get(start) : names.get(i);
            String to = curVal < 0 ? names.get(i) : names.get(start);

            double origStart = bal[start];
            double origI = bal[i];
            if (curVal < 0) {
                bal[start] += settle;
                bal[i] -= settle;
            } else {
                bal[start] -= settle;
                bal[i] += settle;
            }
            current.add(new SettlementDto(from, to, Math.round(settle * 100.0) / 100.0));

            int nextStart = Math.abs(bal[start]) < EPS ? start + 1 : start;
            dfsSettle(nextStart, bal, names, current, best);

            current.remove(current.size() - 1);
            bal[start] = origStart;
            bal[i] = origI;

            // Exact opposite match is always optimal for this pair; no need to branch further
            if (Math.abs(origStart + origI) < EPS) {
                break;
            }
        }
    }

    private List<SettlementDto> greedySettle(List<String> names, List<Double> nonZero) {
        record Balance(String name, double net) {}
        List<Balance> debtors = new ArrayList<>();
        List<Balance> creditors = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            double net = nonZero.get(i);
            if (net < -EPS) debtors.add(new Balance(names.get(i), -net));
            else if (net > EPS) creditors.add(new Balance(names.get(i), net));
        }

        List<SettlementDto> settlements = new ArrayList<>();
        int i = 0, j = 0;
        while (i < debtors.size() && j < creditors.size()) {
            Balance d = debtors.get(i);
            Balance c = creditors.get(j);
            double settle = Math.min(d.net(), c.net());
            settlements.add(new SettlementDto(d.name(), c.name(), Math.round(settle * 100.0) / 100.0));

            double dRem = d.net() - settle;
            double cRem = c.net() - settle;
            if (dRem < EPS) i++;
            else debtors.set(i, new Balance(d.name(), dRem));
            if (cRem < EPS) j++;
            else creditors.set(j, new Balance(c.name(), cRem));
        }
        return settlements;
    }
}
